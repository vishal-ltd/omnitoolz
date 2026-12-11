"use client";

import { useMemo, useState } from "react";
import { ToolWidget } from "@/components/tools/job-ui";
import { Field, Select, TextArea, TextInput } from "@/components/ui/form";
import {
  average,
  bmi,
  bmiCategory,
  breakEvenUnits,
  compoundInterest,
  discount,
  loanPayment,
  markup,
  parseNumberList,
  percentChange,
  percentOf,
  profitMargin,
  roas,
  stdDev,
  tip,
  unitPrice,
  vat,
} from "@/lib/calculators";

type Mode =
  | "percent-of"
  | "percent-change"
  | "stats"
  | "bmi"
  | "tip"
  | "discount"
  | "vat"
  | "compound"
  | "loan"
  | "unit-price"
  | "profit-margin"
  | "markup"
  | "break-even"
  | "roas";

const MODES: Array<{ value: Mode; label: string }> = [
  { value: "percent-of", label: "Percentage of a value" },
  { value: "percent-change", label: "Percentage change" },
  { value: "stats", label: "Average & statistics" },
  { value: "bmi", label: "BMI" },
  { value: "tip", label: "Tip" },
  { value: "discount", label: "Discount" },
  { value: "vat", label: "VAT / sales tax" },
  { value: "compound", label: "Compound interest" },
  { value: "loan", label: "Loan payment (EMI)" },
  { value: "unit-price", label: "Unit price" },
  { value: "profit-margin", label: "Profit margin" },
  { value: "markup", label: "Markup" },
  { value: "break-even", label: "Break-even units" },
  { value: "roas", label: "ROAS (ad return)" },
];

interface ResultRow {
  label: string;
  value: string;
}

function format(value: number | null, digits = 4): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return value.toLocaleString(undefined, { maximumFractionDigits: digits });
}

const INITIAL_INPUTS: Record<string, string> = {
  a: "15",
  b: "200",
  from: "50",
  to: "75",
  list: "2, 4, 6, 8",
  weight: "70",
  height: "175",
  bill: "40",
  percent: "15",
  price: "80",
  amount: "100",
  rate: "20",
  vatMode: "add",
  principal: "1000",
  years: "2",
  compounds: "1",
  months: "360",
  quantity: "4",
  marginRevenue: "1000",
  marginCost: "600",
  markupPrice: "100",
  markupCost: "60",
  beFixed: "5000",
  bePrice: "25",
  beVariable: "10",
  adRevenue: "4000",
  adSpend: "1000",
};

export default function CalculatorWorkbenchTool() {
  const [mode, setMode] = useState<Mode>("percent-of");
  const [inputs, setInputs] = useState<Record<string, string>>(INITIAL_INPUTS);

  function set(key: string, value: string) {
    setInputs((current) => ({ ...current, [key]: value }));
  }

  const rows = useMemo<ResultRow[]>(() => {
    const num = (key: string) => Number(inputs[key] ?? "0");
    switch (mode) {
      case "percent-of":
        return [{ label: `${num("a")}% of ${num("b")}`, value: format(percentOf(num("a"), num("b"))) }];
      case "percent-change": {
        const change = percentChange(num("from"), num("to"));
        return [
          { label: "Change", value: change === null ? "from can't be 0" : `${format(change, 2)}%` },
          { label: "Difference", value: format(num("to") - num("from")) },
        ];
      }
      case "stats": {
        const values = parseNumberList(inputs.list ?? "");
        return [
          { label: "Count", value: format(values.length, 0) },
          { label: "Sum", value: format(values.reduce((sum, value) => sum + value, 0)) },
          { label: "Average", value: format(average(values)) },
          { label: "Min", value: values.length ? format(Math.min(...values)) : "—" },
          { label: "Max", value: values.length ? format(Math.max(...values)) : "—" },
          { label: "Std. deviation", value: format(stdDev(values)) },
        ];
      }
      case "bmi": {
        const value = bmi(num("weight"), num("height"));
        return [
          { label: "BMI", value: format(value, 1) },
          { label: "Category", value: value === null ? "—" : bmiCategory(value) },
        ];
      }
      case "tip": {
        const result = tip(num("bill"), num("percent"));
        return [
          { label: "Tip", value: format(result.tip, 2) },
          { label: "Total", value: format(result.total, 2) },
        ];
      }
      case "discount": {
        const result = discount(num("price"), num("percent"));
        return [
          { label: "You save", value: format(result.saved, 2) },
          { label: "Final price", value: format(result.final, 2) },
        ];
      }
      case "vat": {
        const result = vat(num("amount"), num("rate"), inputs.vatMode === "remove" ? "remove" : "add");
        return [
          { label: "Net", value: format(result.net, 2) },
          { label: "Tax", value: format(result.tax, 2) },
          { label: "Gross", value: format(result.gross, 2) },
        ];
      }
      case "compound": {
        const result = compoundInterest(num("principal"), num("rate"), num("years"), num("compounds"));
        return [
          { label: "Balance", value: format(result.balance, 2) },
          { label: "Interest earned", value: format(result.interest, 2) },
        ];
      }
      case "loan": {
        const result = loanPayment(num("principal"), num("rate"), num("months"));
        if (!result) return [{ label: "Loan", value: "Enter a principal and a term above 0" }];
        return [
          { label: "Monthly payment", value: format(result.monthly, 2) },
          { label: "Total paid", value: format(result.total, 2) },
          { label: "Total interest", value: format(result.interest, 2) },
        ];
      }
      case "unit-price": {
        const result = unitPrice(num("price"), num("quantity"));
        return [{ label: "Price per unit", value: result === null ? "quantity can't be 0" : format(result, 4) }];
      }
      case "profit-margin": {
        const margin = profitMargin(num("marginRevenue"), num("marginCost"));
        return [
          { label: "Profit", value: format(num("marginRevenue") - num("marginCost"), 2) },
          {
            label: "Margin",
            value: margin === null ? "revenue must be above 0, cost ≥ 0" : `${format(margin, 2)}%`,
          },
        ];
      }
      case "markup": {
        const result = markup(num("markupPrice"), num("markupCost"));
        return [
          { label: "Markup", value: result === null ? "cost must be above 0" : `${format(result, 2)}%` },
          { label: "Profit", value: format(num("markupPrice") - num("markupCost"), 2) },
        ];
      }
      case "break-even": {
        const units = breakEvenUnits(num("beFixed"), num("bePrice"), num("beVariable"));
        return [
          {
            label: "Break-even units",
            value: units === null ? "price must exceed variable cost" : format(units, 0),
          },
          { label: "Contribution / unit", value: format(num("bePrice") - num("beVariable"), 2) },
          {
            label: "Revenue at break-even",
            value: units === null ? "—" : format(units * num("bePrice"), 2),
          },
        ];
      }
      case "roas": {
        const result = roas(num("adRevenue"), num("adSpend"));
        return [
          { label: "ROAS", value: result === null ? "ad spend must be above 0" : `${format(result, 2)}×` },
          { label: "As percent", value: result === null ? "—" : `${format(result * 100, 0)}%` },
          { label: "Profit", value: format(num("adRevenue") - num("adSpend"), 2) },
        ];
      }
    }
  }, [mode, inputs]);

  function numberField(key: string, label: string, hint?: string) {
    return (
      <Field key={key} label={label} hint={hint}>
        <TextInput
          type="number"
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
        <Field label="Calculator">
          <Select value={mode} onChange={(event) => setMode(event.target.value as Mode)} aria-label="Calculator">
            {MODES.map((entry) => (
              <option key={entry.value} value={entry.value}>
                {entry.label}
              </option>
            ))}
          </Select>
        </Field>

        <div className="grid gap-3 border-[3px] border-dashed border-line-strong bg-canvas/60 p-4 sm:grid-cols-2">
          {mode === "percent-of" && <>{numberField("a", "Percent", "%")}{numberField("b", "Of value")}</>}
          {mode === "percent-change" && <>{numberField("from", "From")}{numberField("to", "To")}</>}
          {mode === "stats" && (
            <Field label="Numbers" hint="Any separators: commas, spaces, new lines" className="sm:col-span-2">
              <TextArea
                value={inputs.list ?? ""}
                onChange={(event) => set("list", event.target.value)}
                rows={4}
                aria-label="Numbers"
              />
            </Field>
          )}
          {mode === "bmi" && <>{numberField("weight", "Weight", "kg")}{numberField("height", "Height", "cm")}</>}
          {mode === "tip" && <>{numberField("bill", "Bill amount")}{numberField("percent", "Tip", "%")}</>}
          {mode === "discount" && <>{numberField("price", "Original price")}{numberField("percent", "Discount", "%")}</>}
          {mode === "vat" && (
            <>
              {numberField("amount", "Amount")}
              {numberField("rate", "Rate", "%")}
              <Field label="Mode">
                <Select value={inputs.vatMode} onChange={(event) => set("vatMode", event.target.value)} aria-label="VAT mode">
                  <option value="add">Add tax to a net amount</option>
                  <option value="remove">Remove tax from a gross amount</option>
                </Select>
              </Field>
            </>
          )}
          {mode === "compound" && (
            <>
              {numberField("principal", "Principal")}
              {numberField("rate", "Annual rate", "%")}
              {numberField("years", "Years")}
              {numberField("compounds", "Compounds per year", "12 = monthly, 1 = yearly")}
            </>
          )}
          {mode === "loan" && (
            <>
              {numberField("principal", "Loan amount")}
              {numberField("rate", "Annual rate", "%")}
              {numberField("months", "Term", "months")}
            </>
          )}
          {mode === "unit-price" && <>{numberField("price", "Total price")}{numberField("quantity", "Quantity")}</>}
          {mode === "profit-margin" && (
            <>
              {numberField("marginRevenue", "Revenue")}
              {numberField("marginCost", "Cost")}
            </>
          )}
          {mode === "markup" && (
            <>
              {numberField("markupPrice", "Selling price")}
              {numberField("markupCost", "Cost")}
            </>
          )}
          {mode === "break-even" && (
            <>
              {numberField("beFixed", "Fixed costs")}
              {numberField("bePrice", "Price per unit")}
              {numberField("beVariable", "Variable cost per unit")}
            </>
          )}
          {mode === "roas" && (
            <>
              {numberField("adRevenue", "Revenue from ads")}
              {numberField("adSpend", "Ad spend")}
            </>
          )}
        </div>

        <div
          role="status"
          aria-live="polite"
          aria-label="Calculator result"
          className="grid gap-[3px] border-[3px] border-edge bg-line p-[3px] shadow-pixel-sm sm:grid-cols-3"
        >
          {rows.map((row) => (
            <div key={row.label} className="bg-canvas px-3 py-3 text-center">
              <p className="break-words font-body text-2xl text-ink tabular-nums">{row.value}</p>
              <p className="mt-1 font-display text-display-xs tracking-wide text-ink-soft uppercase">{row.label}</p>
            </div>
          ))}
        </div>

        <p className="text-sm text-ink-soft">
          Estimates only — check money and health numbers with their respective professionals.
          Everything is computed in this tab.
        </p>
      </div>
    </ToolWidget>
  );
}
