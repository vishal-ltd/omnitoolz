/** Everyday calculator math (pure, unit-testable). */

export function percentOf(percent: number, value: number): number {
  return (percent / 100) * value;
}

/** Percentage change from `from` to `to`; null when `from` is zero. */
export function percentChange(from: number, to: number): number | null {
  if (from === 0) return null;
  return ((to - from) / Math.abs(from)) * 100;
}

export function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/** Population standard deviation (divides by n, not n−1). */
export function stdDev(values: number[]): number | null {
  const mean = average(values);
  if (mean === null) return null;
  const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

export function bmi(weightKg: number, heightCm: number): number | null {
  if (weightKg <= 0 || heightCm <= 0) return null;
  const meters = heightCm / 100;
  return weightKg / (meters * meters);
}

export function bmiCategory(value: number): string {
  if (value < 18.5) return "Underweight";
  if (value < 25) return "Normal weight";
  if (value < 30) return "Overweight";
  return "Obese";
}

export function tip(bill: number, percent: number): { tip: number; total: number } {
  const amount = (bill * percent) / 100;
  return { tip: amount, total: bill + amount };
}

export function discount(price: number, percent: number): { saved: number; final: number } {
  const saved = (price * percent) / 100;
  return { saved, final: price - saved };
}

/** Adds tax to a net amount, or backs it out of a gross amount. */
export function vat(amount: number, ratePercent: number, mode: "add" | "remove"): { net: number; tax: number; gross: number } {
  if (mode === "add") {
    const tax = (amount * ratePercent) / 100;
    return { net: amount, tax, gross: amount + tax };
  }
  const net = amount / (1 + ratePercent / 100);
  return { net, tax: amount - net, gross: amount };
}

export function compoundInterest(
  principal: number,
  annualRatePercent: number,
  years: number,
  compoundsPerYear: number,
): { balance: number; interest: number } {
  const periods = Math.max(1, compoundsPerYear);
  const rate = annualRatePercent / 100 / periods;
  const balance = principal * (1 + rate) ** (periods * years);
  return { balance, interest: balance - principal };
}

/** Fixed-rate amortized loan; null for impossible terms. */
export function loanPayment(
  principal: number,
  annualRatePercent: number,
  months: number,
): { monthly: number; total: number; interest: number } | null {
  if (principal <= 0 || months <= 0) return null;
  const monthlyRate = annualRatePercent / 100 / 12;
  const monthly =
    monthlyRate === 0
      ? principal / months
      : (principal * monthlyRate) / (1 - (1 + monthlyRate) ** -months);
  const total = monthly * months;
  return { monthly, total, interest: total - principal };
}

export function unitPrice(price: number, quantity: number): number | null {
  if (quantity <= 0) return null;
  return price / quantity;
}

/** Gross profit margin as a percent of revenue; null for impossible inputs. */
export function profitMargin(revenue: number, cost: number): number | null {
  if (!Number.isFinite(revenue) || !Number.isFinite(cost)) return null;
  if (revenue <= 0 || cost < 0) return null;
  return ((revenue - cost) / revenue) * 100;
}

/** Markup as a percent of cost; null when cost isn't positive. */
export function markup(price: number, cost: number): number | null {
  if (!Number.isFinite(price) || !Number.isFinite(cost)) return null;
  if (cost <= 0 || price < 0) return null;
  return ((price - cost) / cost) * 100;
}

/**
 * Units to sell to cover fixed costs, rounded up (a fraction of a unit can't
 * be sold). Null when the price can't beat the variable cost.
 */
export function breakEvenUnits(
  fixedCosts: number,
  pricePerUnit: number,
  variableCostPerUnit: number,
): number | null {
  if (![fixedCosts, pricePerUnit, variableCostPerUnit].every(Number.isFinite)) return null;
  if (fixedCosts < 0 || pricePerUnit <= 0 || variableCostPerUnit < 0) return null;
  const contribution = pricePerUnit - variableCostPerUnit;
  if (contribution <= 0) return null;
  return Math.ceil(fixedCosts / contribution);
}

/** Return on ad spend (revenue ÷ spend); null for non-positive spend. */
export function roas(revenue: number, adSpend: number): number | null {
  if (!Number.isFinite(revenue) || !Number.isFinite(adSpend)) return null;
  if (adSpend <= 0 || revenue < 0) return null;
  return revenue / adSpend;
}

/** Parses a free-form list of numbers ("1, 2 3\n4") into an array. */
export function parseNumberList(input: string): number[] {
  return (input.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
}
