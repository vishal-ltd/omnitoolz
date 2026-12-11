"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Field, SegmentedControl, TextInput } from "@/components/ui/form";
import {
  countdownRemaining,
  formatCountdown,
  formatLap,
  formatStopwatch,
  formatZoneTime,
  isValidTimeZone,
  pomodoroPhase,
  WORLD_CLOCK_ZONES,
  zoneLabel,
} from "@/lib/time-tools";

type Mode = "stopwatch" | "countdown" | "pomodoro" | "world";

const MODES: Array<{ value: Mode; label: string }> = [
  { value: "stopwatch", label: "Stopwatch" },
  { value: "countdown", label: "Countdown" },
  { value: "pomodoro", label: "Pomodoro" },
  { value: "world", label: "World clock" },
];

const PHASE_LABELS = {
  work: "Work",
  shortBreak: "Short break",
  longBreak: "Long break",
} as const;

const DEFAULT_COUNTDOWN_MS = 5 * 60_000;

function minutesToMs(value: string): number {
  const minutes = Number(value);
  return Number.isFinite(minutes) && minutes > 0 ? Math.round(minutes * 60_000) : 0;
}

function secondsToMs(value: string): number {
  const seconds = Number(value);
  return Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds * 1000) : 0;
}

function clampProgress(value: number): number {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}

/** Short square-wave chime; silently does nothing when audio is unavailable. */
function beep(context: AudioContext | null): void {
  if (!context) return;
  try {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "square";
    oscillator.frequency.value = 880;
    gain.gain.setValueAtTime(0.06, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.3);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.3);
  } catch {
    // Sound is a nicety; the timer still finished.
  }
}

function Clock({ value, label }: { value: string; label: string }) {
  return (
    <div className="border-[3px] border-edge bg-canvas px-4 py-6 text-center shadow-pixel-sm">
      <p
        role="timer"
        aria-live="off"
        aria-label={label}
        className="break-words font-body text-5xl leading-none text-ink tabular-nums sm:text-6xl"
      >
        {value}
      </p>
    </div>
  );
}

function ProgressBar({
  progress,
  label,
  tone = "brand",
}: {
  progress: number;
  label: string;
  tone?: "brand" | "ok";
}) {
  const percent = Math.round(clampProgress(progress) * 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className="h-5 overflow-hidden border-[3px] border-edge bg-card"
    >
      <div
        className={`h-full transition-[width] duration-200 ${
          tone === "ok" ? "pixel-stripes-ok" : "pixel-stripes"
        }`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

export default function TimeToolsTool() {
  const [mode, setMode] = useState<Mode>("stopwatch");
  const audioRef = useRef<AudioContext | null>(null);

  // Stopwatch: elapsed = base + (now - startedAt) while running.
  const [swRunning, setSwRunning] = useState(false);
  const [swElapsed, setSwElapsed] = useState(0);
  const [laps, setLaps] = useState<number[]>([]);
  const swBaseRef = useRef(0);
  const swStartedAtRef = useRef(0);

  // Countdown: endAt drives the clock while running, remainingRef while paused.
  const [cdRunning, setCdRunning] = useState(false);
  const [cdMinutes, setCdMinutes] = useState("5");
  const [cdSeconds, setCdSeconds] = useState("0");
  const [cdRemaining, setCdRemaining] = useState(DEFAULT_COUNTDOWN_MS);
  const [cdTotal, setCdTotal] = useState(DEFAULT_COUNTDOWN_MS);
  const [cdAnnouncement, setCdAnnouncement] = useState("");
  const cdEndAtRef = useRef(0);
  const cdRemainingRef = useRef(DEFAULT_COUNTDOWN_MS);

  // Pomodoro: elapsed grows forever; the phase is derived from it.
  const [pomoRunning, setPomoRunning] = useState(false);
  const [pomoElapsed, setPomoElapsed] = useState(0);
  const [workMin, setWorkMin] = useState("25");
  const [breakMin, setBreakMin] = useState("5");
  const [longBreakMin, setLongBreakMin] = useState("15");
  const [cyclesInput, setCyclesInput] = useState("4");
  const pomoBaseRef = useRef(0);
  const pomoStartedAtRef = useRef(0);

  // World clock: ticks once a second while visible; `now` stays null until
  // mounted so server and client render the same placeholder.
  const [now, setNow] = useState<number | null>(null);
  const [zones, setZones] = useState<string[]>([...WORLD_CLOCK_ZONES]);
  const [zoneInput, setZoneInput] = useState("");
  const [zoneError, setZoneError] = useState("");

  const pomodoroConfig = useMemo(
    () => ({
      workMs: minutesToMs(workMin),
      breakMs: minutesToMs(breakMin),
      longBreakMs: minutesToMs(longBreakMin),
      cyclesBeforeLongBreak: Math.max(1, Math.floor(Number(cyclesInput)) || 1),
    }),
    [workMin, breakMin, longBreakMin, cyclesInput],
  );

  const pomoPhase = useMemo(
    () => pomodoroPhase(pomoElapsed, pomodoroConfig),
    [pomoElapsed, pomodoroConfig],
  );

  // One animation loop drives every running timer; timestamps live in refs so
  // each frame is computed from the clock, not from the previous frame.
  useEffect(() => {
    if (!swRunning && !cdRunning && !pomoRunning) return;
    let frame = 0;
    const tick = () => {
      const now = performance.now();
      if (swRunning) {
        setSwElapsed(swBaseRef.current + now - swStartedAtRef.current);
      }
      if (cdRunning && cdEndAtRef.current > 0) {
        const remaining = countdownRemaining(cdEndAtRef.current, now);
        cdRemainingRef.current = remaining;
        setCdRemaining(remaining);
        if (remaining <= 0) {
          cdEndAtRef.current = 0;
          setCdRunning(false);
          setCdAnnouncement("Countdown finished.");
          beep(audioRef.current);
        }
      }
      if (pomoRunning) {
        setPomoElapsed(pomoBaseRef.current + now - pomoStartedAtRef.current);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [swRunning, cdRunning, pomoRunning]);

  useEffect(() => {
    if (mode !== "world") return;
    setNow(Date.now());
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [mode]);

  useEffect(() => {
    return () => {
      const context = audioRef.current;
      audioRef.current = null;
      if (context && context.state !== "closed") {
        void context.close().catch(() => {
          // Already closed by the browser.
        });
      }
    };
  }, []);

  function toggleStopwatch() {
    if (swRunning) {
      swBaseRef.current += performance.now() - swStartedAtRef.current;
      setSwElapsed(swBaseRef.current);
      setSwRunning(false);
    } else {
      swStartedAtRef.current = performance.now();
      setSwRunning(true);
    }
  }

  function resetStopwatch() {
    setSwRunning(false);
    swBaseRef.current = 0;
    // A frame may still fire before the effect cleans up: keep its math at 0.
    swStartedAtRef.current = performance.now();
    setSwElapsed(0);
    setLaps([]);
  }

  function addLap() {
    const elapsed = swRunning
      ? swBaseRef.current + performance.now() - swStartedAtRef.current
      : swElapsed;
    setLaps((current) => [...current, elapsed]);
  }

  function countdownDuration(): number {
    return minutesToMs(cdMinutes) + secondsToMs(cdSeconds);
  }

  function setCountdownInputs(minutes: string, seconds: string) {
    setCdMinutes(minutes);
    setCdSeconds(seconds);
    if (cdRunning) return;
    const duration = minutesToMs(minutes) + secondsToMs(seconds);
    cdRemainingRef.current = duration;
    setCdRemaining(duration);
    setCdTotal(duration);
  }

  function prepareAudio() {
    try {
      if (!audioRef.current) {
        const AudioCtor =
          window.AudioContext ??
          (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtor) return;
        audioRef.current = new AudioCtor();
      }
      // The context is created inside the Start click, so browsers allow it.
      if (audioRef.current.state === "suspended") void audioRef.current.resume();
    } catch {
      audioRef.current = null;
    }
  }

  function toggleCountdown() {
    if (cdRunning) {
      cdRemainingRef.current = countdownRemaining(cdEndAtRef.current, performance.now());
      setCdRemaining(cdRemainingRef.current);
      cdEndAtRef.current = 0;
      setCdRunning(false);
      setCdAnnouncement("Countdown paused.");
      return;
    }
    const remaining = cdRemainingRef.current > 0 ? cdRemainingRef.current : countdownDuration();
    if (remaining <= 0) return;
    prepareAudio();
    cdEndAtRef.current = performance.now() + remaining;
    cdRemainingRef.current = remaining;
    setCdRemaining(remaining);
    setCdTotal(remaining);
    setCdRunning(true);
    setCdAnnouncement("Countdown started.");
  }

  function resetCountdown() {
    setCdRunning(false);
    cdEndAtRef.current = 0;
    const duration = countdownDuration();
    cdRemainingRef.current = duration;
    setCdRemaining(duration);
    setCdTotal(duration);
    setCdAnnouncement("");
  }

  function togglePomodoro() {
    if (pomoRunning) {
      pomoBaseRef.current += performance.now() - pomoStartedAtRef.current;
      setPomoElapsed(pomoBaseRef.current);
      setPomoRunning(false);
    } else {
      pomoStartedAtRef.current = performance.now();
      setPomoRunning(true);
    }
  }

  function resetPomodoro() {
    setPomoRunning(false);
    pomoBaseRef.current = 0;
    pomoStartedAtRef.current = performance.now();
    setPomoElapsed(0);
  }

  function addZone() {
    const zone = zoneInput.trim();
    if (!zone) return;
    if (!isValidTimeZone(zone)) {
      setZoneError(`“${zone}” isn't a known IANA time zone (try Europe/Paris).`);
      return;
    }
    if (zones.includes(zone)) {
      setZoneError("That zone is already on the board.");
      return;
    }
    setZones((current) => [...current, zone]);
    setZoneInput("");
    setZoneError("");
  }

  function removeZone(zone: string) {
    setZones((current) => current.filter((entry) => entry !== zone));
  }

  const countdownProgress =
    cdTotal > 0 ? clampProgress(1 - cdRemaining / cdTotal) : 0;
  const countdownCanStart = cdRunning || cdRemaining > 0 || countdownDuration() > 0;

  return (
    <ToolWidget>
      <div className="space-y-4">
        <SegmentedControl<Mode>
          ariaLabel="Time tool"
          value={mode}
          onChange={setMode}
          options={MODES}
        />

        {mode === "stopwatch" && (
          <div className="space-y-4">
            <Clock value={formatStopwatch(swElapsed)} label="Stopwatch" />

            <div className="flex flex-wrap gap-2">
              <Button onClick={toggleStopwatch}>{swRunning ? "Pause" : "Start"}</Button>
              <Button variant="secondary" onClick={resetStopwatch}>
                Reset
              </Button>
              <Button variant="secondary" onClick={addLap} disabled={!swRunning}>
                Lap
              </Button>
            </div>

            {laps.length > 0 && (
              <ol className="max-h-64 divide-y-[3px] divide-line overflow-y-auto border-[3px] border-edge bg-card shadow-pixel-sm">
                {laps
                  .map((total, index) => ({ total, index }))
                  .reverse()
                  .map(({ total, index }) => (
                    <li key={index} className="flex items-center justify-between gap-3 px-3 py-2">
                      <span className="font-display text-display-xs uppercase text-ink-soft">
                        Lap {index + 1}
                      </span>
                      <span className="font-body text-lg text-ink tabular-nums">
                        +{formatLap(total - (index > 0 ? laps[index - 1] : 0))}
                      </span>
                      <span className="font-body text-lg text-ink-soft tabular-nums">
                        {formatLap(total)}
                      </span>
                    </li>
                  ))}
              </ol>
            )}
          </div>
        )}

        {mode === "countdown" && (
          <div className="space-y-4">
            <Clock value={formatCountdown(cdRemaining)} label="Countdown" />
            <ProgressBar progress={countdownProgress} label="Countdown progress" />

            <div className="grid gap-3 border-[3px] border-dashed border-line-strong bg-canvas/60 p-4 sm:grid-cols-2">
              <Field label="Minutes">
                <TextInput
                  type="number"
                  min={0}
                  value={cdMinutes}
                  disabled={cdRunning}
                  onChange={(event) => setCountdownInputs(event.target.value, cdSeconds)}
                  aria-label="Countdown minutes"
                />
              </Field>
              <Field label="Seconds" hint="Added to the minutes">
                <TextInput
                  type="number"
                  min={0}
                  value={cdSeconds}
                  disabled={cdRunning}
                  onChange={(event) => setCountdownInputs(cdMinutes, event.target.value)}
                  aria-label="Countdown seconds"
                />
              </Field>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button onClick={toggleCountdown} disabled={!countdownCanStart}>
                {cdRunning ? "Pause" : "Start"}
              </Button>
              <Button variant="secondary" onClick={resetCountdown}>
                Reset
              </Button>
            </div>

            <p role="status" aria-live="polite" className="min-h-5 text-sm text-ink-soft">
              {cdAnnouncement}
            </p>
          </div>
        )}

        {mode === "pomodoro" && (
          <div className="space-y-4">
            <Clock value={formatCountdown(pomoPhase.remainingMs)} label="Pomodoro" />
            <ProgressBar
              progress={pomoPhase.phaseProgress}
              label="Pomodoro phase progress"
              tone={pomoPhase.phase === "work" ? "brand" : "ok"}
            />

            <p
              role="status"
              aria-live="polite"
              className="font-display text-display-xs uppercase text-ink-soft"
            >
              {PHASE_LABELS[pomoPhase.phase]} · cycle {pomoPhase.cycle} of{" "}
              {pomodoroConfig.cyclesBeforeLongBreak}
            </p>

            <div className="grid gap-3 border-[3px] border-dashed border-line-strong bg-canvas/60 p-4 sm:grid-cols-2">
              <Field label="Work" hint="minutes">
                <TextInput
                  type="number"
                  min={1}
                  value={workMin}
                  onChange={(event) => setWorkMin(event.target.value)}
                  aria-label="Work minutes"
                />
              </Field>
              <Field label="Short break" hint="minutes">
                <TextInput
                  type="number"
                  min={1}
                  value={breakMin}
                  onChange={(event) => setBreakMin(event.target.value)}
                  aria-label="Short break minutes"
                />
              </Field>
              <Field label="Long break" hint="minutes">
                <TextInput
                  type="number"
                  min={1}
                  value={longBreakMin}
                  onChange={(event) => setLongBreakMin(event.target.value)}
                  aria-label="Long break minutes"
                />
              </Field>
              <Field label="Cycles before long break">
                <TextInput
                  type="number"
                  min={1}
                  value={cyclesInput}
                  onChange={(event) => setCyclesInput(event.target.value)}
                  aria-label="Cycles before long break"
                />
              </Field>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button onClick={togglePomodoro}>{pomoRunning ? "Pause" : "Start"}</Button>
              <Button variant="secondary" onClick={resetPomodoro}>
                Reset
              </Button>
            </div>
          </div>
        )}

        {mode === "world" && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {zones.map((zone) => {
                const formatted = now === null ? null : formatZoneTime(now, zone);
                return (
                  <div
                    key={zone}
                    className="border-[3px] border-edge bg-canvas px-3 py-3 shadow-pixel-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-display text-display-xs uppercase text-ink">
                          {zoneLabel(zone)}
                        </p>
                        <p className="truncate text-xs text-ink-soft">{zone}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeZone(zone)}
                        aria-label={`Remove ${zone}`}
                        className="flex size-8 shrink-0 items-center justify-center border-[3px] border-edge bg-card font-display text-base text-ink shadow-pixel-sm transition-colors hover:bg-err-soft"
                      >
                        ×
                      </button>
                    </div>
                    <p className="mt-2 font-body text-3xl leading-none text-ink tabular-nums">
                      {formatted?.time ?? "--:--:--"}
                    </p>
                    <p className="mt-1 font-body text-base text-ink-soft">
                      {formatted
                        ? `${formatted.weekday} ${formatted.date}`
                        : "Waiting for the clock…"}
                    </p>
                  </div>
                );
              })}
            </div>

            {zones.length === 0 && (
              <p className="font-body text-lg text-ink-soft">
                No zones on the board — add one below.
              </p>
            )}

            <div className="grid gap-3 border-[3px] border-dashed border-line-strong bg-canvas/60 p-4 sm:grid-cols-[1fr_auto] sm:items-end">
              <Field label="Add a time zone" hint="IANA name, e.g. Europe/Paris">
                <TextInput
                  value={zoneInput}
                  onChange={(event) => {
                    setZoneInput(event.target.value);
                    setZoneError("");
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      addZone();
                    }
                  }}
                  placeholder="Europe/Paris"
                  list="world-clock-zone-options"
                  aria-label="Time zone to add"
                />
              </Field>
              <Button onClick={addZone}>Add zone</Button>
            </div>
            <datalist id="world-clock-zone-options">
              {WORLD_CLOCK_ZONES.map((zone) => (
                <option key={zone} value={zone} />
              ))}
            </datalist>
            {zoneError && <p className="text-sm text-err">{zoneError}</p>}
          </div>
        )}

        <p className="text-sm text-ink-soft">
          Timers read the clock instead of counting ticks, so they stay accurate when the
          tab is throttled. The world clock refreshes every second from your device clock.
          Everything runs in this tab.
        </p>
      </div>
    </ToolWidget>
  );
}
