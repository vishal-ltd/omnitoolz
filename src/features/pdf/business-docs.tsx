"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { JobError, JobProgress, OptionsPanel, ToolWidget } from "@/components/tools/job-ui";
import { Results } from "@/components/tools/results";
import { useJob } from "@/components/tools/use-job";
import { Button } from "@/components/ui/button";
import { Field, Select, TextArea, TextInput } from "@/components/ui/form";
import { savePdf } from "./pdf-core";
import {
  BUSINESS_DOC_META,
  BUSINESS_DOC_TYPES,
  categoryTotals,
  documentTotals,
  formatMoney,
  lineTotal,
  toWinAnsi,
  type BusinessDocType,
  type CategorizedLineItem,
  type LineItem,
} from "./invoice-math";

const TYPE_NAMES: Record<BusinessDocType, string> = {
  receipt: "Receipt",
  quote: "Quote",
  bill: "Bill",
  "packing-slip": "Packing slip",
  "expense-report": "Expense report",
};

const CURRENCIES = ["$ ", "€ ", "£ ", "Rs. "];

interface ItemRow extends LineItem {
  id: number;
  category: string;
}

let nextItemId = 1;

function makeItem(): ItemRow {
  return { id: nextItemId++, description: "", quantity: 1, unitPrice: 0, category: "" };
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function BusinessDocsTool() {
  const { state, start, reset, retry } = useJob();
  const [docType, setDocType] = useState<BusinessDocType>("receipt");
  const [number, setNumber] = useState(BUSINESS_DOC_META.receipt.numberPlaceholder);
  const [date, setDate] = useState(todayIso());
  const [dateExtra, setDateExtra] = useState("");
  const [fromName, setFromName] = useState("");
  const [fromDetails, setFromDetails] = useState("");
  const [toName, setToName] = useState("");
  const [toDetails, setToDetails] = useState("");
  const [currency, setCurrency] = useState("$ ");
  const [taxPercent, setTaxPercent] = useState(0);
  const [notes, setNotes] = useState("");
  const [extraText, setExtraText] = useState("");
  const [items, setItems] = useState<ItemRow[]>([makeItem()]);

  const meta = BUSINESS_DOC_META[docType];

  const filledRows = items.filter((item) => item.description.trim() !== "" && item.quantity > 0);
  const filledItems: LineItem[] = filledRows.map(({ description, quantity, unitPrice }) => ({
    description,
    quantity,
    unitPrice,
  }));
  const totals = documentTotals(filledItems, taxPercent);
  const categorized: CategorizedLineItem[] = filledRows.map(
    ({ description, quantity, unitPrice, category }) => ({ description, quantity, unitPrice, category }),
  );
  const categories = categoryTotals(categorized);

  function changeType(next: BusinessDocType) {
    // Only replace the number when it is still the untouched default.
    if (number.trim() === "" || number === BUSINESS_DOC_META[docType].numberPlaceholder) {
      setNumber(BUSINESS_DOC_META[next].numberPlaceholder);
    }
    if (!BUSINESS_DOC_META[next].dateLabel) setDateExtra("");
    if (!BUSINESS_DOC_META[next].extraLabel) setExtraText("");
    setDocType(next);
  }

  function updateItem(id: number, patch: Partial<ItemRow>) {
    setItems((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  async function generate() {
    await start(async ({ report }) => {
      report("Laying out the document…", 0.8);
      const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
      const doc = await PDFDocument.create();
      let page = doc.addPage([595.28, 841.89]);
      const regular = await doc.embedFont(StandardFonts.Helvetica);
      const bold = await doc.embedFont(StandardFonts.HelveticaBold);
      const ink = rgb(0.12, 0.13, 0.18);
      const soft = rgb(0.42, 0.43, 0.5);
      const accent = rgb(0.36, 0.33, 0.91);
      const t = (text: string) => toWinAnsi(text);

      const left = 50;
      const right = 545;
      let y = 792;

      // Headline
      page.drawText(meta.title, { x: left, y, size: 26, font: bold, color: ink });
      const numberText = t(number.trim() || meta.numberPlaceholder);
      const numberWidth = bold.widthOfTextAtSize(numberText, 12);
      page.drawText(numberText, { x: right - numberWidth, y: y + 4, size: 12, font: bold, color: accent });
      y -= 20;
      const dateLine = [date, meta.dateLabel && dateExtra ? `${meta.dateLabel}: ${dateExtra}` : ""]
        .filter(Boolean)
        .join(" · ");
      const dateText = t(dateLine);
      const dateWidth = regular.widthOfTextAtSize(dateText, 10);
      page.drawText(dateText, { x: right - dateWidth, y, size: 10, font: regular, color: soft });
      y -= 16;

      // Parties
      y -= 10;
      page.drawText(meta.fromLabel, { x: left, y, size: 8, font: bold, color: soft });
      const toX = 320;
      page.drawText(meta.toLabel, { x: toX, y, size: 8, font: bold, color: soft });
      y -= 14;
      const partyLine = (text: string, x: number) => {
        const sanitized = t(text);
        if (!sanitized) return;
        page.drawText(sanitized, { x, y, size: 10, font: bold, color: ink });
        y -= 13;
      };
      const fromYStart = y;
      partyLine(fromName.trim() || "Your business", left);
      for (const line of t(fromDetails).split("\n").slice(0, 4)) {
        page.drawText(line, { x: left, y, size: 9, font: regular, color: soft });
        y -= 12;
      }
      y = fromYStart;
      partyLine(toName.trim() || "Customer", toX);
      for (const line of t(toDetails).split("\n").slice(0, 4)) {
        page.drawText(line, { x: toX, y, size: 9, font: regular, color: soft });
        y -= 12;
      }
      y = Math.min(y, fromYStart - 70) - 16;

      // Type-specific details (payment method, PO number, shipping notes…)
      const extraLines = t(extraText)
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
      if (meta.extraLabel && extraLines.length > 0) {
        page.drawText(meta.extraLabel.toUpperCase(), { x: left, y, size: 8, font: bold, color: soft });
        y -= 13;
        for (const line of extraLines.slice(0, 3)) {
          const shown = line.length > 92 ? `${line.slice(0, 91)}…` : line;
          page.drawText(shown, { x: left, y, size: 9, font: regular, color: ink });
          y -= 12;
        }
        y -= 6;
      }

      // Items table
      const colQty = 380;
      const colRate = 455;
      const colAmount = right;
      const rowLine = () => {
        page.drawLine({
          start: { x: left, y },
          end: { x: right, y },
          thickness: 1,
          color: rgb(0.85, 0.85, 0.88),
        });
      };
      const rightText = (text: string, x: number, size: number, font: typeof regular, color = ink) => {
        const clean = t(text);
        page.drawText(clean, { x: x - font.widthOfTextAtSize(clean, size), y, size, font, color });
      };
      const tableHeader = () => {
        page.drawText("DESCRIPTION", { x: left, y, size: 8, font: bold, color: soft });
        rightText("QTY", colQty, 8, bold, soft);
        rightText("RATE", colRate, 8, bold, soft);
        rightText("AMOUNT", colAmount, 8, bold, soft);
        y -= 6;
        rowLine();
        y -= 16;
      };
      tableHeader();

      for (const item of filledRows) {
        if (y < 200) {
          // Continuation page with a repeated header: rows the totals count
          // must never silently vanish off the bottom of the page.
          page = doc.addPage([595.28, 841.89]);
          y = 792;
          tableHeader();
        }
        const description = t(item.description.trim());
        const shown = description.length > 46 ? `${description.slice(0, 45)}…` : description;
        page.drawText(shown, { x: left, y, size: 10, font: regular, color: ink });
        rightText(String(item.quantity), colQty, 10, regular);
        rightText(formatMoney(item.unitPrice, currency), colRate, 10, regular);
        rightText(formatMoney(lineTotal(item), currency), colAmount, 10, regular);
        y -= 16;
        if (meta.itemCategories && item.category.trim()) {
          page.drawText(t(`Category: ${item.category.trim()}`), {
            x: left,
            y,
            size: 8,
            font: regular,
            color: soft,
          });
          y -= 10;
        }
      }
      y -= 2;
      rowLine();
      y -= 18;
      if (y < 170) {
        page = doc.addPage([595.28, 841.89]);
        y = 792;
      }

      // Totals
      const totalRow = (label: string, amount: string, emphasize: boolean) => {
        const font = emphasize ? bold : regular;
        const size = emphasize ? 12 : 10;
        page.drawText(label, { x: colQty - 60, y, size, font, color: emphasize ? ink : soft });
        rightText(amount, colAmount, size, font);
        y -= emphasize ? 18 : 15;
      };
      totalRow("Subtotal", formatMoney(totals.subtotal, currency), false);
      if (taxPercent > 0) {
        totalRow(`Tax (${taxPercent}%)`, formatMoney(totals.tax, currency), false);
      }
      totalRow("TOTAL", formatMoney(totals.total, currency), true);

      // Expense reports break the total down by category.
      if (meta.itemCategories && categories.length > 0) {
        y -= 6;
        page.drawText("BY CATEGORY", { x: colQty - 60, y, size: 8, font: bold, color: soft });
        y -= 13;
        for (const entry of categories.slice(0, 12)) {
          if (y < 120) {
            page = doc.addPage([595.28, 841.89]);
            y = 792;
          }
          page.drawText(t(entry.category), { x: colQty - 60, y, size: 9, font: regular, color: ink });
          rightText(formatMoney(entry.total, currency), colAmount, 9, regular, soft);
          y -= 12;
        }
      }

      // Notes
      y -= 12;
      const notesText = t(notes.trim());
      if (notesText) {
        const shownNotes = notesText.length > 90 ? `${notesText.slice(0, 89)}…` : notesText;
        page.drawText(shownNotes, { x: left, y, size: 9, font: regular, color: soft });
      }

      const safeNumber = (number.trim() || docType).replace(/[^\w-]+/g, "-");
      return [await savePdf(doc, `${docType}-${safeNumber}.pdf`)];
    }, "Generating PDF…");
  }

  const canGenerate = filledItems.length > 0 && state.phase !== "running";

  return (
    <ToolWidget>
      {state.phase === "done" ? (
        <Results
          results={state.results}
          elapsedMs={state.elapsedMs}
          note={`${filledItems.length} line ${filledItems.length === 1 ? "item" : "items"} · total ${formatMoney(totals.total, currency)}`}
          onReset={reset}
          resetLabel="Adjust & regenerate"
        />
      ) : state.phase === "running" ? (
        <JobProgress state={state} />
      ) : (
        <div className="space-y-4">
          <OptionsPanel title="Document">
            <Field label="Type">
              <Select
                value={docType}
                onChange={(event) => changeType(event.target.value as BusinessDocType)}
                aria-label="Document type"
              >
                {BUSINESS_DOC_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {TYPE_NAMES[type]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={meta.numberLabel}>
              <TextInput
                value={number}
                onChange={(event) => setNumber(event.target.value)}
                placeholder={meta.numberPlaceholder}
                aria-label="Document number"
              />
            </Field>
            <Field label="Date">
              <TextInput
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                aria-label="Document date"
              />
            </Field>
            {meta.dateLabel && (
              <Field label={`${meta.dateLabel} (optional)`}>
                <TextInput
                  type="date"
                  value={dateExtra}
                  onChange={(event) => setDateExtra(event.target.value)}
                  aria-label={meta.dateLabel}
                />
              </Field>
            )}
            {meta.extraLabel && (
              <Field
                label={meta.extraLabel}
                className={meta.extraMultiline ? "sm:col-span-2" : undefined}
              >
                {meta.extraMultiline ? (
                  <TextArea
                    value={extraText}
                    onChange={(event) => setExtraText(event.target.value)}
                    placeholder={meta.extraPlaceholder}
                    aria-label={meta.extraLabel}
                    rows={3}
                  />
                ) : (
                  <TextInput
                    value={extraText}
                    onChange={(event) => setExtraText(event.target.value)}
                    placeholder={meta.extraPlaceholder}
                    aria-label={meta.extraLabel}
                  />
                )}
              </Field>
            )}
          </OptionsPanel>

          <OptionsPanel title="Business / Customer">
            <Field label="Your business name">
              <TextInput
                value={fromName}
                onChange={(event) => setFromName(event.target.value)}
                placeholder="Acme Studio"
                aria-label="Business name"
              />
            </Field>
            <Field label="Your details" hint="Address, email, tax ID — one per line">
              <TextArea
                value={fromDetails}
                onChange={(event) => setFromDetails(event.target.value)}
                placeholder={"hello@acme.dev\nGSTIN 22AAAAA0000A1Z5"}
                aria-label="Business details"
                rows={3}
              />
            </Field>
            <Field label="Customer name">
              <TextInput
                value={toName}
                onChange={(event) => setToName(event.target.value)}
                placeholder="Globex Corp"
                aria-label="Customer name"
              />
            </Field>
            <Field label="Customer details">
              <TextArea
                value={toDetails}
                onChange={(event) => setToDetails(event.target.value)}
                placeholder="billing@globex.com"
                aria-label="Customer details"
                rows={3}
              />
            </Field>
          </OptionsPanel>

          <OptionsPanel title="Line items">
            <div className="space-y-3 sm:col-span-2">
              {items.map((item, index) => (
                <div
                  key={item.id}
                  className="grid grid-cols-2 items-end gap-2 border-[3px] border-edge bg-canvas p-2 sm:grid-cols-[1fr_70px_100px_auto]"
                >
                  <Field label={`Item ${index + 1}`} className="col-span-2 sm:col-span-1">
                    <TextInput
                      value={item.description}
                      onChange={(event) => updateItem(item.id, { description: event.target.value })}
                      placeholder={meta.itemPlaceholder}
                      aria-label={`Item ${index + 1} description`}
                    />
                  </Field>
                  <Field label="Qty">
                    <TextInput
                      type="number"
                      min={0}
                      value={item.quantity}
                      onChange={(event) => updateItem(item.id, { quantity: Number(event.target.value) })}
                      aria-label={`Item ${index + 1} quantity`}
                    />
                  </Field>
                  <Field label="Rate">
                    <TextInput
                      type="number"
                      min={0}
                      step="0.01"
                      value={item.unitPrice}
                      onChange={(event) => updateItem(item.id, { unitPrice: Number(event.target.value) })}
                      aria-label={`Item ${index + 1} unit price`}
                    />
                  </Field>
                  <div className="col-span-2 flex items-center justify-end gap-2 pb-1 sm:col-span-1">
                    <span className="min-w-16 text-right font-body text-lg text-ink">
                      {formatMoney(lineTotal(item), currency)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setItems((current) => current.filter((row) => row.id !== item.id))}
                      disabled={items.length === 1}
                      className="border-[3px] border-edge bg-canvas p-1.5 text-err shadow-[2px_2px_0_0_var(--color-shadow)] disabled:opacity-40"
                      aria-label={`Remove item ${index + 1}`}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  </div>
                  {meta.itemCategories && (
                    <Field label="Category" className="col-span-2 sm:col-span-4">
                      <TextInput
                        value={item.category}
                        onChange={(event) => updateItem(item.id, { category: event.target.value })}
                        placeholder="Travel, Meals, Software…"
                        aria-label={`Item ${index + 1} category`}
                      />
                    </Field>
                  )}
                </div>
              ))}
              <Button variant="secondary" size="sm" onClick={() => setItems((current) => [...current, makeItem()])}>
                <Plus className="size-4" aria-hidden />
                Add item
              </Button>
            </div>
            <Field label="Currency">
              <Select value={currency} onChange={(event) => setCurrency(event.target.value)} aria-label="Currency symbol">
                {CURRENCIES.map((symbol) => (
                  <option key={symbol} value={symbol}>
                    {symbol.trim()} ({symbol.trim() === "Rs." ? "rupees, Indian grouping" : symbol.trim()})
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Tax %">
              <TextInput
                type="number"
                min={0}
                max={99}
                value={taxPercent}
                onChange={(event) => setTaxPercent(Math.max(0, Math.min(99, Number(event.target.value))))}
                aria-label="Tax percentage"
              />
            </Field>
            <Field label="Notes" className="sm:col-span-2">
              <TextInput value={notes} onChange={(event) => setNotes(event.target.value)} aria-label="Notes" />
            </Field>
            <div className="border-[3px] border-edge bg-card p-3 text-right font-body text-lg text-ink shadow-pixel-sm sm:col-span-2">
              <p className="text-ink-soft">Subtotal {formatMoney(totals.subtotal, currency)}</p>
              {taxPercent > 0 && <p className="text-ink-soft">Tax {formatMoney(totals.tax, currency)}</p>}
              <p className="mt-1 font-display text-display-sm text-ink uppercase">
                Total {formatMoney(totals.total, currency)}
              </p>
            </div>
          </OptionsPanel>

          {state.phase === "error" && (
            <JobError
              error={state.error}
              detail={state.errorDetail}
              kind={state.errorKind}
              onRetry={retry}
              onDismiss={reset}
            />
          )}

          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-ink-soft">
              The PDF is built locally and carries no watermark — your data never leaves this tab.
            </p>
            <Button size="lg" disabled={!canGenerate} onClick={generate}>
              Generate PDF
            </Button>
          </div>
        </div>
      )}
    </ToolWidget>
  );
}
