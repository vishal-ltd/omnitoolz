import { describe, expect, it } from "vitest";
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
} from "./calculators";

describe("percentages", () => {
  it("computes a percentage of a value", () => {
    expect(percentOf(15, 200)).toBe(30);
  });

  it("computes percentage change and guards zero", () => {
    expect(percentChange(50, 75)).toBe(50);
    expect(percentChange(80, 60)).toBe(-25);
    expect(percentChange(0, 10)).toBeNull();
  });
});

describe("statistics", () => {
  it("averages and measures spread", () => {
    expect(average([2, 4, 6])).toBe(4);
    expect(stdDev([2, 4, 6])).toBeCloseTo(1.63299, 4);
    expect(average([])).toBeNull();
    expect(stdDev([])).toBeNull();
  });

  it("parses free-form number lists", () => {
    expect(parseNumberList("1, 2 3\n-4.5")).toEqual([1, 2, 3, -4.5]);
  });
});

describe("health and money", () => {
  it("computes BMI and its category", () => {
    expect(bmi(70, 175)).toBeCloseTo(22.857, 2);
    expect(bmiCategory(22.8)).toBe("Normal weight");
    expect(bmiCategory(17)).toBe("Underweight");
    expect(bmiCategory(27)).toBe("Overweight");
    expect(bmiCategory(35)).toBe("Obese");
    expect(bmi(0, 175)).toBeNull();
  });

  it("computes tips and discounts", () => {
    expect(tip(40, 15)).toEqual({ tip: 6, total: 46 });
    expect(discount(80, 25)).toEqual({ saved: 20, final: 60 });
  });

  it("adds and removes VAT", () => {
    expect(vat(100, 20, "add")).toEqual({ net: 100, tax: 20, gross: 120 });
    const removed = vat(120, 20, "remove");
    expect(removed.net).toBeCloseTo(100, 10);
    expect(removed.tax).toBeCloseTo(20, 10);
    expect(removed.gross).toBe(120);
  });

  it("compounds interest", () => {
    const yearly = compoundInterest(1000, 10, 2, 1);
    expect(yearly.balance).toBeCloseTo(1210, 6);
    expect(yearly.interest).toBeCloseTo(210, 6);
    const monthly = compoundInterest(1000, 10, 2, 12);
    expect(monthly.balance).toBeGreaterThan(yearly.balance);
  });

  it("computes an amortized loan payment", () => {
    const loan = loanPayment(100_000, 6, 360)!;
    expect(loan.monthly).toBeCloseTo(599.55, 2);
    expect(loan.total).toBeGreaterThan(100_000);
    expect(loan.interest).toBeGreaterThan(0);
    expect(loanPayment(0, 6, 360)).toBeNull();
    expect(loanPayment(1000, 6, 0)).toBeNull();
    expect(loanPayment(1200, 0, 12)?.monthly).toBe(100);
  });

  it("computes unit price and guards zero quantity", () => {
    expect(unitPrice(10, 4)).toBe(2.5);
    expect(unitPrice(10, 0)).toBeNull();
  });
});

describe("business calculators", () => {
  it("computes profit margin and allows a loss", () => {
    expect(profitMargin(1000, 600)).toBeCloseTo(40);
    expect(profitMargin(1000, 1200)).toBeCloseTo(-20);
    expect(profitMargin(0, 100)).toBeNull();
    expect(profitMargin(1000, -1)).toBeNull();
    expect(profitMargin(Number.NaN, 100)).toBeNull();
  });

  it("computes markup from cost", () => {
    expect(markup(100, 60)).toBeCloseTo(66.6667, 4);
    expect(markup(50, 100)).toBeCloseTo(-50);
    expect(markup(100, 0)).toBeNull();
    expect(markup(-1, 10)).toBeNull();
  });

  it("computes break-even units, rounded up", () => {
    expect(breakEvenUnits(1000, 10, 6)).toBe(250);
    expect(breakEvenUnits(1001, 10, 6)).toBe(251);
    expect(breakEvenUnits(0, 10, 6)).toBe(0);
    // No contribution margin means it can never break even.
    expect(breakEvenUnits(1000, 10, 10)).toBeNull();
    expect(breakEvenUnits(1000, 10, 12)).toBeNull();
    expect(breakEvenUnits(-1, 10, 6)).toBeNull();
    expect(breakEvenUnits(1000, 0, 6)).toBeNull();
    expect(breakEvenUnits(1000, 10, -1)).toBeNull();
  });

  it("computes ROAS and guards ad spend", () => {
    expect(roas(2000, 500)).toBe(4);
    expect(roas(500, 1000)).toBe(0.5);
    expect(roas(1000, 0)).toBeNull();
    expect(roas(-1, 100)).toBeNull();
    expect(roas(Number.POSITIVE_INFINITY, 100)).toBeNull();
  });
});
