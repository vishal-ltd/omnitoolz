/** Pure number theory and math helpers for the Math Toolkit tool. */

const FACTORIAL_LIMIT = 1000;
const WORDS_LIMIT = 999_999_999;

const ONES = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
];

const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

export function isPrime(n: number): boolean {
  if (!Number.isInteger(n) || n < 2) return false;
  if (n < 4) return true;
  if (n % 2 === 0 || n % 3 === 0) return false;
  for (let divisor = 5; divisor * divisor <= n; divisor += 6) {
    if (n % divisor === 0 || n % (divisor + 2) === 0) return false;
  }
  return true;
}

/** Prime factors in ascending order with repetition (12 → [2, 2, 3]). */
export function primeFactors(n: number): number[] {
  if (!Number.isInteger(n) || n < 2) {
    throw new Error("Prime factors need a whole number of 2 or more.");
  }
  const factors: number[] = [];
  let remaining = n;
  for (let divisor = 2; divisor * divisor <= remaining; divisor += 1) {
    while (remaining % divisor === 0) {
      factors.push(divisor);
      remaining /= divisor;
    }
  }
  if (remaining > 1) factors.push(remaining);
  return factors;
}

/** Exact factorial as a BigInt; capped so an accidental 1e9 can't freeze the tab. */
export function factorial(n: number): bigint {
  if (!Number.isInteger(n) || n < 0) {
    throw new Error("Factorial needs a whole number of 0 or more.");
  }
  if (n > FACTORIAL_LIMIT) {
    throw new Error(`Factorial is capped at ${FACTORIAL_LIMIT}.`);
  }
  let result = 1n;
  for (let value = 2n; value <= BigInt(n); value += 1n) {
    result *= value;
  }
  return result;
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) [x, y] = [y, x % y];
  return x;
}

export function lcm(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return Math.abs((a / gcd(a, b)) * b);
}

/** Roots of ax² + bx + c = 0, sorted ascending; empty when there are no real roots. */
export function solveQuadratic(a: number, b: number, c: number): { discriminant: number; roots: number[] } {
  if (a === 0) {
    throw new Error("a can't be 0 in a quadratic equation.");
  }
  const discriminant = b * b - 4 * a * c;
  if (discriminant < 0) return { discriminant, roots: [] };
  if (discriminant === 0) return { discriminant, roots: [-b / (2 * a)] };
  const squareRoot = Math.sqrt(discriminant);
  const roots = [(-b - squareRoot) / (2 * a), (-b + squareRoot) / (2 * a)].sort((x, y) => x - y);
  return { discriminant, roots };
}

/** Solves the proportion a : b = c : x for x; null when a is 0. */
export function ratioSolve(a: number, b: number, c: number): number | null {
  if (a === 0) return null;
  const x = (b * c) / a;
  return Number.isFinite(x) ? x : null;
}

/**
 * Percent difference between two values using their mean as the reference:
 * |a − b| / ((a + b) / 2) × 100, and 0 when both are 0.
 */
export function percentDifference(a: number, b: number): number {
  if (a === 0 && b === 0) return 0;
  return (Math.abs(a - b) / ((a + b) / 2)) * 100;
}

/** Logarithm of a positive value in a valid base (positive, not 1); null otherwise. */
export function logarithm(value: number, base: number): number | null {
  if (value <= 0 || base <= 0 || base === 1) return null;
  const result = Math.log(value) / Math.log(base);
  return Number.isFinite(result) ? result : null;
}

/** Real nth root; null for a zero/non-integer degree or an even root of a negative value. */
export function nthRoot(value: number, n: number): number | null {
  if (!Number.isInteger(n) || n === 0) return null;
  if (value < 0 && n % 2 === 0) return null;
  const sign = value < 0 ? -1 : 1;
  const result = sign * Math.abs(value) ** (1 / n);
  return Number.isFinite(result) ? result : null;
}

function chunkToWords(n: number): string {
  const parts: string[] = [];
  if (n >= 100) {
    parts.push(`${ONES[Math.floor(n / 100)]} hundred`);
    n %= 100;
  }
  if (n >= 20) {
    const tens = TENS[Math.floor(n / 10)];
    const ones = n % 10;
    parts.push(ones === 0 ? tens : `${tens}-${ONES[ones]}`);
  } else if (n > 0) {
    parts.push(ONES[n]);
  }
  return parts.join(" ");
}

/** English words for whole numbers up to ±999,999,999. */
export function numberToWords(n: number): string {
  if (!Number.isInteger(n) || Math.abs(n) > WORDS_LIMIT) {
    throw new Error("Number to words supports whole numbers from -999,999,999 to 999,999,999.");
  }
  if (n === 0) return "zero";
  const negative = n < 0;
  let remaining = Math.abs(n);
  const chunks: Array<[number, string]> = [
    [1_000_000, "million"],
    [1_000, "thousand"],
    [1, ""],
  ];
  const parts: string[] = [];
  for (const [size, label] of chunks) {
    const chunk = Math.floor(remaining / size);
    remaining %= size;
    if (chunk === 0) continue;
    const words = chunkToWords(chunk);
    parts.push(label ? `${words} ${label}` : words);
  }
  return `${negative ? "negative " : ""}${parts.join(" ")}`;
}
