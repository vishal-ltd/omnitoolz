"use client";

import { useEffect, useMemo, useState } from "react";
import { ToolWidget } from "@/components/tools/job-ui";
import { Field, Select, TextInput } from "@/components/ui/form";
import {
  addDays,
  ageBetween,
  differenceBetween,
  formatDateInput,
  parseDateInput,
  workingDaysBetween,
} from "@/lib/date-time";

type Mode = "age" | "difference" | "add" | "working";

const MODES: Array<{ value: Mode; label: string }> = [
  { value: "age", label: "Age" },
  { value: "difference", label: "Date difference" },
  { value: "add", label: "Add / subtract days" },
  { value: "working", label: "Working days" },
];

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const INITIAL_INPUTS: Record<string, string> = {
  birth: "",
  asOf: "",
  start: "",
  end: "",
  addDate: "",
  addDays: "7",
  workStart: "",
  workEnd: "",
};

interface ResultRow {
  label: string;
  value: string;
}

interface Outcome {
  rows: ResultRow[];
  message: string | null;
}

/** Today in the user's local calendar, then carried as a UTC date-only value. */
function todayInput(): string {
  const now = new Date();
  return formatDateInput(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())));
}

function count(value: number): string {
  return value.toLocaleString();
}

export default function DateTimeToolkitTool() {
  const [mode, setMode] = useState<Mode>("age");
  const [inputs, setInputs] = useState<Record<string, string>>(INITIAL_INPUTS);

  // Fill the date fields after mount so server and client render the same
  // markup (the local "today" can differ between them).
  useEffect(() => {
    const today = todayInput();
    setInputs((current) => ({
      ...current,
      asOf: current.asOf || today,
      start: current.start || today,
      end: current.end || today,
      addDate: current.addDate || today,
      workStart: current.workStart || today,
      workEnd: current.workEnd || today,
    }));
  }, []);

  function set(key: string, value: string) {
    setInputs((current) => ({ ...current, [key]: value }));
  }

  const outcome = useMemo<Outcome>(() => {
    const input = (key: string) => inputs[key] ?? "";

    switch (mode) {
      case "age": {
        if (input("birth") === "") return { rows: [], message: "Pick a birth date to see an age." };
        const birth = parseDateInput(input("birth"));
        if (!birth) return { rows: [], message: "That birth date doesn't look valid — use YYYY-MM-DD." };
        if (input("asOf") === "") return { rows: [], message: "Pick the date to measure the age as of." };
        const asOf = parseDateInput(input("asOf"));
        if (!asOf) return { rows: [], message: "That \"as of\" date doesn't look valid — use YYYY-MM-DD." };
        const age = ageBetween(birth, asOf);
        if (!age) {
          return {
            rows: [],
            message: "The birth date is after the \"as of\" date. Swap the dates to measure an age.",
          };
        }
        return {
          rows: [
            { label: "Age", value: `${age.years}y ${age.months}m ${age.days}d` },
            { label: "Total days", value: count(age.totalDays) },
            { label: "Total weeks", value: count(Math.floor(age.totalDays / 7)) },
          ],
          message: null,
        };
      }

      case "difference": {
        if (input("start") === "") return { rows: [], message: "Pick a start date." };
        const start = parseDateInput(input("start"));
        if (!start) return { rows: [], message: "That start date doesn't look valid — use YYYY-MM-DD." };
        if (input("end") === "") return { rows: [], message: "Pick an end date." };
        const end = parseDateInput(input("end"));
        if (!end) return { rows: [], message: "That end date doesn't look valid — use YYYY-MM-DD." };
        const diff = differenceBetween(start, end);
        return {
          rows: [
            { label: "Days", value: count(diff.days) },
            { label: "Weeks", value: `${diff.weeks}w ${diff.weeksRemainder}d` },
            { label: "Whole months", value: count(diff.months) },
            {
              label: "Direction",
              value: diff.direction === 0 ? "Same day" : diff.direction > 0 ? "End is later" : "End is earlier",
            },
          ],
          message: null,
        };
      }

      case "add": {
        if (input("addDate") === "") return { rows: [], message: "Pick a date to shift." };
        const date = parseDateInput(input("addDate"));
        if (!date) return { rows: [], message: "That date doesn't look valid — use YYYY-MM-DD." };
        const raw = input("addDays");
        const days = Number(raw);
        if (raw.trim() === "" || !Number.isFinite(days)) {
          return { rows: [], message: "Enter how many days to add (use a negative number to subtract)." };
        }
        const result = addDays(date, days);
        return {
          rows: [
            { label: "Result date", value: formatDateInput(result) },
            { label: "Weekday", value: WEEKDAYS[result.getUTCDay()] },
          ],
          message: null,
        };
      }

      case "working": {
        if (input("workStart") === "") return { rows: [], message: "Pick a start date." };
        const start = parseDateInput(input("workStart"));
        if (!start) return { rows: [], message: "That start date doesn't look valid — use YYYY-MM-DD." };
        if (input("workEnd") === "") return { rows: [], message: "Pick an end date." };
        const end = parseDateInput(input("workEnd"));
        if (!end) return { rows: [], message: "That end date doesn't look valid — use YYYY-MM-DD." };
        const signedWeekdays = workingDaysBetween(start, end);
        const totalDays = differenceBetween(start, end).days;
        const weekdays = Math.abs(signedWeekdays);
        return {
          rows: [
            { label: "Weekdays", value: count(weekdays) },
            { label: "Weekend days", value: count(totalDays - weekdays) },
            { label: "Total days", value: count(totalDays) },
            ...(signedWeekdays < 0 ? [{ label: "Direction", value: "End is earlier" }] : []),
          ],
          message: null,
        };
      }
    }
  }, [mode, inputs]);

  function dateField(key: string, label: string, hint?: string) {
    return (
      <Field key={key} label={label} hint={hint}>
        <TextInput
          type="date"
          value={inputs[key] ?? ""}
          onChange={(event) => set(key, event.target.value)}
          aria-label={label}
        />
      </Field>
    );
  }

  return (
    <ToolWidget>
      <div className="space-y-4">
        <Field label="Mode">
          <Select value={mode} onChange={(event) => setMode(event.target.value as Mode)} aria-label="Mode">
            {MODES.map((entry) => (
              <option key={entry.value} value={entry.value}>
                {entry.label}
              </option>
            ))}
          </Select>
        </Field>

        <div className="grid gap-3 border-[3px] border-dashed border-line-strong bg-canvas/60 p-4 sm:grid-cols-2">
          {mode === "age" && (
            <>
              {dateField("birth", "Birth date")}
              {dateField("asOf", "As of", "Defaults to today")}
            </>
          )}
          {mode === "difference" && (
            <>
              {dateField("start", "Start date")}
              {dateField("end", "End date")}
            </>
          )}
          {mode === "add" && (
            <>
              {dateField("addDate", "Date")}
              <Field label="Days" hint="Negative numbers subtract">
                <TextInput
                  type="number"
                  step={1}
                  value={inputs.addDays ?? ""}
                  onChange={(event) => set("addDays", event.target.value)}
                  aria-label="Days to add"
                />
              </Field>
            </>
          )}
          {mode === "working" && (
            <>
              {dateField("workStart", "Start date")}
              {dateField("workEnd", "End date")}
            </>
          )}
        </div>

        <div role="status" aria-live="polite" aria-label="Date & time result" className="space-y-3">
          {outcome.message ? (
            <p className="border-[3px] border-dashed border-line-strong bg-canvas/60 px-4 py-3 text-sm leading-relaxed text-ink-soft">
              {outcome.message}
            </p>
          ) : (
            <div className="grid gap-[3px] border-[3px] border-edge bg-line p-[3px] shadow-pixel-sm sm:grid-cols-3">
              {outcome.rows.map((row) => (
                <div key={row.label} className="bg-canvas px-3 py-3 text-center">
                  <p className="break-words font-body text-2xl text-ink tabular-nums">{row.value}</p>
                  <p className="mt-1 font-display text-display-xs tracking-wide text-ink-soft uppercase">
                    {row.label}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <p className="text-sm text-ink-soft">
          Calendar dates only — every date is compared in UTC, so time zones and daylight
          saving never shift the result. Everything is computed in this tab.
        </p>
      </div>
    </ToolWidget>
  );
}
