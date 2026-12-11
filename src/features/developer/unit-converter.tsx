"use client";

import { useMemo, useState } from "react";
import { OptionsPanel, ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Field, Select, TextInput } from "@/components/ui/form";
import { convertUnit, unitGroups } from "@/lib/units";

function formatResult(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  if (value !== 0 && (Math.abs(value) >= 1e12 || Math.abs(value) < 1e-6)) {
    return value.toExponential(6);
  }
  return value.toLocaleString(undefined, { maximumFractionDigits: 8 });
}

export default function UnitConverterTool() {
  const [groupId, setGroupId] = useState(unitGroups[0].id);
  const group = unitGroups.find((candidate) => candidate.id === groupId) ?? unitGroups[0];
  const [fromId, setFromId] = useState(group.units[0].id);
  const [toId, setToId] = useState(group.units[1].id);
  const [value, setValue] = useState("1");

  const numeric = Number(value);
  const result = useMemo(
    () => (value.trim() !== "" && Number.isFinite(numeric) ? convertUnit(numeric, fromId, toId) : null),
    [numeric, value, fromId, toId],
  );

  function changeGroup(nextId: string) {
    const next = unitGroups.find((candidate) => candidate.id === nextId) ?? unitGroups[0];
    setGroupId(next.id);
    setFromId(next.units[0].id);
    setToId(next.units[1].id);
  }

  async function copy() {
    const text = formatResult(result);
    if (text === "—") return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard may be blocked — the result stays visible.
    }
  }

  return (
    <ToolWidget>
      <div className="space-y-4">
        <Field label="Category">
          <Select value={groupId} onChange={(event) => changeGroup(event.target.value)} aria-label="Unit category">
            {unitGroups.map((candidate) => (
              <option key={candidate.id} value={candidate.id}>
                {candidate.label}
              </option>
            ))}
          </Select>
        </Field>

        <OptionsPanel title="Convert">
          <Field label="Value">
            <TextInput
              type="number"
              inputMode="decimal"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              aria-label="Value to convert"
              placeholder="1"
            />
          </Field>
          <Field label="From">
            <Select value={fromId} onChange={(event) => setFromId(event.target.value)} aria-label="From unit">
              {group.units.map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {unit.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="To">
            <Select value={toId} onChange={(event) => setToId(event.target.value)} aria-label="To unit">
              {group.units.map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {unit.label}
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex items-end pb-1">
            <Button
              variant="secondary"
              onClick={() => {
                setFromId(toId);
                setToId(fromId);
              }}
            >
              Swap units
            </Button>
          </div>
        </OptionsPanel>

        <div className="border-[3px] border-edge bg-brand-soft px-4 py-4 shadow-pixel-sm" role="status" aria-live="polite">
          <p className="font-display text-display-xs tracking-wide text-ink-soft uppercase">Result</p>
          <p className="mt-1 break-all font-body text-3xl leading-tight text-ink tabular-nums">
            {formatResult(result)}
          </p>
          <p className="mt-1 font-body text-base text-ink-soft">
            {value.trim() === "" ? "Enter a value to convert" : `${value} ${group.units.find((unit) => unit.id === fromId)?.label ?? ""}`}
          </p>
        </div>

        <div className="flex gap-3">
          <Button onClick={copy} disabled={formatResult(result) === "—"}>
            Copy result
          </Button>
          <Button variant="secondary" onClick={() => setValue("1")}>
            Reset value
          </Button>
        </div>
      </div>
    </ToolWidget>
  );
}
