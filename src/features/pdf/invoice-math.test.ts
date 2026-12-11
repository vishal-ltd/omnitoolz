import { describe, expect, it } from "vitest";
import {
  BUSINESS_DOC_META,
  BUSINESS_DOC_TYPES,
  categoryTotals,
  documentTotals,
  formatMoney,
  invoiceTotals,
  lineTotal,
  moneyLocale,
  roundMoney,
  toWinAnsi,
} from "./invoice-math";

describe("invoice-math", () => {
  it("multiplies quantity by unit price with cent rounding", () => {
    expect(lineTotal({ description: "x", quantity: 3, unitPrice: 4.5 })).toBe(13.5);
    expect(lineTotal({ description: "x", quantity: 3, unitPrice: 0.1 })).toBe(0.3);
    expect(lineTotal({ description: "x", quantity: 0, unitPrice: 99 })).toBe(0);
  });

  it("survives classic floating point traps", () => {
    expect(
      lineTotal({ description: "x", quantity: 3, unitPrice: 19.99 }),
    ).toBeCloseTo(59.97, 2);
  });

  it("sums items and applies tax to the rounded subtotal", () => {
    const totals = invoiceTotals(
      [
        { description: "a", quantity: 2, unitPrice: 10 },
        { description: "b", quantity: 1, unitPrice: 5.005 },
      ],
      18,
    );
    expect(totals.subtotal).toBe(25.01); // 20 + 5.01 (5.005 rounds to 5.01)
    expect(totals.tax).toBeCloseTo(4.5, 2);
    expect(totals.total).toBeCloseTo(29.51, 2);
  });

  it("handles zero tax and empty item lists", () => {
    expect(invoiceTotals([], 18)).toEqual({ subtotal: 0, tax: 0, total: 0 });
    expect(invoiceTotals([{ description: "a", quantity: 1, unitPrice: 10 }], 0).tax).toBe(0);
  });

  it("formats money with two decimals and a currency prefix", () => {
    expect(formatMoney(1234.5, "$ ")).toBe("$ 1,234.50");
    expect(formatMoney(0, "€ ")).toBe("€ 0.00");
  });

  it("uses Indian digit grouping for rupees", () => {
    expect(moneyLocale("Rs. ")).toBe("en-IN");
    expect(moneyLocale("$ ")).toBe("en-US");
    expect(formatMoney(1234567.89, "Rs. ")).toBe("Rs. 12,34,567.89");
  });

  it("maps the rupee sign and keeps WinAnsi text drawable", () => {
    expect(toWinAnsi("Total ₹450")).toBe("Total Rs.450");
    expect(toWinAnsi("Naïve café — “quoted”")).toBe("Naïve café — “quoted”");
    expect(toWinAnsi("日本語")).toBe("???");
    expect(toWinAnsi("line\nbreak")).toBe("line\nbreak");
  });

  it("rounds half cents above the Number.EPSILON blind spot", () => {
    expect(roundMoney(8.005)).toBe(8.01);
    expect(roundMoney(1.005)).toBe(1.01);
    expect(roundMoney(2.675)).toBe(2.68);
    expect(roundMoney(0.145)).toBe(0.15);
    expect(roundMoney(-8.005)).toBe(-8.01);
    expect(roundMoney(5.005)).toBe(5.01);
  });

  it("marks non-WinAnsi scripts and emoji instead of throwing", () => {
    expect(toWinAnsi("你好 🙂")).toBe("?? ??");
    expect(toWinAnsi("€ ‘quoted’ – — ™")).toBe("€ ‘quoted’ – — ™");
  });
});

describe("business document helpers", () => {
  it("has metadata for every type with a unique title", () => {
    expect(BUSINESS_DOC_TYPES).toHaveLength(5);
    for (const type of BUSINESS_DOC_TYPES) {
      const meta = BUSINESS_DOC_META[type];
      expect(meta.title.length).toBeGreaterThan(0);
      expect(meta.numberLabel.length).toBeGreaterThan(0);
      expect(meta.fromLabel.length).toBeGreaterThan(0);
      expect(meta.toLabel.length).toBeGreaterThan(0);
      expect(meta.itemPlaceholder.length).toBeGreaterThan(0);
    }
    const titles = BUSINESS_DOC_TYPES.map((type) => BUSINESS_DOC_META[type].title);
    expect(new Set(titles).size).toBe(titles.length);
  });

  it("gives each document type its own labels and extra fields", () => {
    expect(BUSINESS_DOC_META.receipt.extraLabel).toBe("Payment method");
    expect(BUSINESS_DOC_META.quote.dateLabel).toBe("Valid until");
    expect(BUSINESS_DOC_META.bill.extraLabel).toBe("PO number");
    expect(BUSINESS_DOC_META["packing-slip"].extraMultiline).toBe(true);
    expect(BUSINESS_DOC_META["expense-report"].itemCategories).toBe(true);
    expect(BUSINESS_DOC_META.receipt.dateLabel).toBeNull();
  });

  it("adds the item count to the shared invoice totals", () => {
    const totals = documentTotals(
      [
        { description: "a", quantity: 2, unitPrice: 10 },
        { description: "b", quantity: 1, unitPrice: 5 },
      ],
      10,
    );
    expect(totals).toEqual({ subtotal: 25, tax: 2.5, total: 27.5, itemCount: 2 });
    expect(documentTotals([], 18)).toEqual({ subtotal: 0, tax: 0, total: 0, itemCount: 0 });
  });

  it("groups expense rows by category, biggest first", () => {
    expect(
      categoryTotals([
        { description: "Taxi", quantity: 1, unitPrice: 20, category: "Travel" },
        { description: "Lunch", quantity: 1, unitPrice: 12, category: "Meals" },
        { description: "Train", quantity: 2, unitPrice: 10, category: "Travel" },
        { description: "Misc", quantity: 1, unitPrice: 1, category: "  " },
      ]),
    ).toEqual([
      { category: "Travel", total: 40 },
      { category: "Meals", total: 12 },
      { category: "Uncategorized", total: 1 },
    ]);
  });
});
