import { describe, expect, it } from "vitest";
import {
  factorial,
  gcd,
  isPrime,
  lcm,
  logarithm,
  nthRoot,
  numberToWords,
  percentDifference,
  primeFactors,
  ratioSolve,
  solveQuadratic,
} from "./math-toolkit";

describe("isPrime", () => {
  it("rejects everything below 2", () => {
    expect(isPrime(-7)).toBe(false);
    expect(isPrime(0)).toBe(false);
    expect(isPrime(1)).toBe(false);
  });

  it("recognises small and large primes around boundaries", () => {
    expect(isPrime(2)).toBe(true);
    expect(isPrime(3)).toBe(true);
    expect(isPrime(97)).toBe(true);
    expect(isPrime(100)).toBe(false);
    expect(isPrime(4)).toBe(false);
  });

  it("rejects non-integers", () => {
    expect(isPrime(2.5)).toBe(false);
  });
});

describe("primeFactors", () => {
  it("factors composites with repetition", () => {
    expect(primeFactors(12)).toEqual([2, 2, 3]);
    expect(primeFactors(100)).toEqual([2, 2, 5, 5]);
  });

  it("returns the number itself for primes", () => {
    expect(primeFactors(97)).toEqual([97]);
  });

  it("throws below 2", () => {
    expect(() => primeFactors(0)).toThrow(Error);
    expect(() => primeFactors(1)).toThrow(Error);
    expect(() => primeFactors(-10)).toThrow(Error);
  });
});

describe("factorial", () => {
  it("computes exact BigInt values", () => {
    expect(factorial(0)).toBe(1n);
    expect(factorial(5)).toBe(120n);
    expect(factorial(10)).toBe(3628800n);
  });

  it("throws for negatives and non-integers", () => {
    expect(() => factorial(-1)).toThrow(Error);
    expect(() => factorial(2.5)).toThrow(Error);
  });

  it("caps huge inputs", () => {
    expect(() => factorial(1001)).toThrow(Error);
  });
});

describe("gcd and lcm", () => {
  it("computes the greatest common divisor", () => {
    expect(gcd(48, 18)).toBe(6);
    expect(gcd(-12, 18)).toBe(6);
    expect(gcd(0, 5)).toBe(5);
    expect(gcd(0, 0)).toBe(0);
  });

  it("computes the least common multiple", () => {
    expect(lcm(4, 6)).toBe(12);
    expect(lcm(-4, 6)).toBe(12);
    expect(lcm(0, 5)).toBe(0);
  });
});

describe("solveQuadratic", () => {
  it("finds two real roots sorted ascending", () => {
    const result = solveQuadratic(1, -5, 6);
    expect(result.discriminant).toBe(1);
    expect(result.roots).toEqual([2, 3]);
  });

  it("finds a repeated root", () => {
    const result = solveQuadratic(1, -2, 1);
    expect(result.discriminant).toBe(0);
    expect(result.roots).toEqual([1]);
  });

  it("returns no roots when the discriminant is negative", () => {
    const result = solveQuadratic(1, 0, 1);
    expect(result.discriminant).toBe(-4);
    expect(result.roots).toEqual([]);
  });

  it("throws when a is 0", () => {
    expect(() => solveQuadratic(0, 2, 1)).toThrow(Error);
  });
});

describe("ratioSolve", () => {
  it("solves a : b = c : x for x", () => {
    expect(ratioSolve(2, 3, 4)).toBe(6);
    expect(ratioSolve(5, 10, 2)).toBe(4);
  });

  it("returns null when a is 0", () => {
    expect(ratioSolve(0, 3, 4)).toBeNull();
  });
});

describe("percentDifference", () => {
  it("measures the difference against the mean", () => {
    expect(percentDifference(40, 60)).toBe(40);
  });

  it("is symmetric", () => {
    expect(percentDifference(60, 40)).toBe(percentDifference(40, 60));
    expect(percentDifference(7, 7)).toBe(0);
  });

  it("returns 0 when both values are 0", () => {
    expect(percentDifference(0, 0)).toBe(0);
  });
});

describe("logarithm", () => {
  it("computes logs in any valid base", () => {
    expect(logarithm(1000, 10)).toBeCloseTo(3, 10);
    expect(logarithm(8, 2)).toBeCloseTo(3, 10);
  });

  it("guards invalid values and bases", () => {
    expect(logarithm(0, 10)).toBeNull();
    expect(logarithm(-5, 10)).toBeNull();
    expect(logarithm(10, 0)).toBeNull();
    expect(logarithm(10, 1)).toBeNull();
  });
});

describe("nthRoot", () => {
  it("computes real roots", () => {
    expect(nthRoot(27, 3)).toBeCloseTo(3, 10);
    expect(nthRoot(16, 4)).toBeCloseTo(2, 10);
    expect(nthRoot(-8, 3)).toBeCloseTo(-2, 10);
    expect(nthRoot(8, -3)).toBeCloseTo(0.5, 10);
  });

  it("guards invalid degrees and even roots of negatives", () => {
    expect(nthRoot(-16, 2)).toBeNull();
    expect(nthRoot(8, 0)).toBeNull();
    expect(nthRoot(8, 2.5)).toBeNull();
  });
});

describe("numberToWords", () => {
  it("spells small numbers", () => {
    expect(numberToWords(0)).toBe("zero");
    expect(numberToWords(13)).toBe("thirteen");
    expect(numberToWords(42)).toBe("forty-two");
  });

  it("spells larger numbers with scales", () => {
    expect(numberToWords(1001)).toBe("one thousand one");
    expect(numberToWords(123456)).toBe(
      "one hundred twenty-three thousand four hundred fifty-six",
    );
    expect(numberToWords(999_999_999)).toBe(
      "nine hundred ninety-nine million nine hundred ninety-nine thousand nine hundred ninety-nine",
    );
  });

  it("handles negatives", () => {
    expect(numberToWords(-42)).toBe("negative forty-two");
  });

  it("throws beyond the supported range", () => {
    expect(() => numberToWords(1_000_000_000)).toThrow(Error);
    expect(() => numberToWords(-1_000_000_000)).toThrow(Error);
    expect(() => numberToWords(1.5)).toThrow(Error);
  });
});
