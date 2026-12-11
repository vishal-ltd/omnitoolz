/** Pure invoice math + PDF-text sanitizing (unit-testable, no DOM). */

export interface LineItem {
  description: string;
  quantity: number;
  unitPrice: number;
}

export function roundMoney(value: number): number {
  // Number.EPSILON is too small above ~4 to flip x.xx5 float representations
  // (8.005 * 100 === 800.4999…). toPrecision(12) restores the intended decimal
  // before rounding; negatives round half away from zero like positives.
  const scaled = Number((Math.abs(value) * 100).toPrecision(12));
  const rounded = Math.round(scaled) / 100;
  return value < 0 ? -rounded : rounded;
}

export function lineTotal(item: LineItem): number {
  return roundMoney(item.quantity * item.unitPrice);
}

export interface InvoiceTotals {
  subtotal: number;
  tax: number;
  total: number;
}

export function invoiceTotals(items: LineItem[], taxPercent: number): InvoiceTotals {
  const subtotal = roundMoney(items.reduce((sum, item) => sum + lineTotal(item), 0));
  const tax = roundMoney((subtotal * taxPercent) / 100);
  return { subtotal, tax, total: roundMoney(subtotal + tax) };
}

/** The business documents the generator can produce. */
export const BUSINESS_DOC_TYPES = [
  "receipt",
  "quote",
  "bill",
  "packing-slip",
  "expense-report",
] as const;

export type BusinessDocType = (typeof BUSINESS_DOC_TYPES)[number];

export interface BusinessDocMeta {
  /** Heading printed on the PDF. */
  title: string;
  /** Label and placeholder of the document number field. */
  numberLabel: string;
  numberPlaceholder: string;
  /** Headings above the two party blocks. */
  fromLabel: string;
  toLabel: string;
  /** Optional second date field (valid-until, due date, ship date). */
  dateLabel: string | null;
  /** Optional field beyond the shared ones (payment method, PO number…). */
  extraLabel: string | null;
  extraPlaceholder: string;
  extraMultiline: boolean;
  /** Placeholder for a line item description. */
  itemPlaceholder: string;
  /** Line items carry a category (expense report). */
  itemCategories: boolean;
}

/** Per-type titles, labels and extra fields used by the document generator. */
export const BUSINESS_DOC_META: Record<BusinessDocType, BusinessDocMeta> = {
  receipt: {
    title: "RECEIPT",
    numberLabel: "Receipt no.",
    numberPlaceholder: "RCT-001",
    fromLabel: "FROM",
    toLabel: "RECEIVED FROM",
    dateLabel: null,
    extraLabel: "Payment method",
    extraPlaceholder: "Card, cash, UPI…",
    extraMultiline: false,
    itemPlaceholder: "Item or service",
    itemCategories: false,
  },
  quote: {
    title: "QUOTE",
    numberLabel: "Quote no.",
    numberPlaceholder: "QT-001",
    fromLabel: "FROM",
    toLabel: "PREPARED FOR",
    dateLabel: "Valid until",
    extraLabel: null,
    extraPlaceholder: "",
    extraMultiline: false,
    itemPlaceholder: "Service or product",
    itemCategories: false,
  },
  bill: {
    title: "BILL",
    numberLabel: "Bill no.",
    numberPlaceholder: "BILL-001",
    fromLabel: "FROM",
    toLabel: "BILL TO",
    dateLabel: "Due date",
    extraLabel: "PO number",
    extraPlaceholder: "PO-1234",
    extraMultiline: false,
    itemPlaceholder: "Item purchased",
    itemCategories: false,
  },
  "packing-slip": {
    title: "PACKING SLIP",
    numberLabel: "Slip no.",
    numberPlaceholder: "PS-001",
    fromLabel: "SHIP FROM",
    toLabel: "SHIP TO",
    dateLabel: "Ship date",
    extraLabel: "Shipping details",
    extraPlaceholder: "Carrier, tracking number, delivery notes…",
    extraMultiline: true,
    itemPlaceholder: "Item shipped",
    itemCategories: false,
  },
  "expense-report": {
    title: "EXPENSE REPORT",
    numberLabel: "Report no.",
    numberPlaceholder: "EXP-001",
    fromLabel: "EMPLOYEE",
    toLabel: "DEPARTMENT / PROJECT",
    dateLabel: null,
    extraLabel: "Approved by",
    extraPlaceholder: "Manager name",
    extraMultiline: false,
    itemPlaceholder: "Expense description",
    itemCategories: true,
  },
};

export interface DocumentTotals extends InvoiceTotals {
  /** Number of line items the totals were computed from. */
  itemCount: number;
}

/** Invoice totals plus the line count the document summary shows. */
export function documentTotals(items: LineItem[], taxPercent: number): DocumentTotals {
  return { ...invoiceTotals(items, taxPercent), itemCount: items.length };
}

export interface CategorizedLineItem extends LineItem {
  category: string;
}

/** Per-category expense totals, largest first; blank categories are "Uncategorized". */
export function categoryTotals(
  items: CategorizedLineItem[],
): Array<{ category: string; total: number }> {
  const totals = new Map<string, number>();
  for (const item of items) {
    const category = item.category.trim() || "Uncategorized";
    totals.set(category, roundMoney((totals.get(category) ?? 0) + lineTotal(item)));
  }
  return [...totals.entries()]
    .map(([category, total]) => ({ category, total }))
    .sort((a, b) => b.total - a.total || a.category.localeCompare(b.category));
}

/** Locale for grouping digits — Indian grouping for rupees, western otherwise. */
export function moneyLocale(currency: string): string {
  return currency.includes("Rs") ? "en-IN" : "en-US";
}

export function formatMoney(amount: number, currency: string): string {
  return `${currency.trim()} ${amount.toLocaleString(moneyLocale(currency), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Standard PDF fonts (WinAnsi / CP-1252) cannot draw the rupee sign and most
 * non-Latin scripts — shared with the converters so every standard-font draw
 * path sanitizes identically.
 */
export { sanitize as toWinAnsi } from "./convert-core";
