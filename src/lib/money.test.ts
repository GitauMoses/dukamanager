import { describe, it, expect } from "vitest";
import {
  formatKES,
  parseKESToCents,
  weightedAvgCostCents,
  marginPercent,
} from "./money";

describe("formatKES", () => {
  it("formats whole shillings", () => {
    expect(formatKES(5000)).toMatch(/KES\s?50\.00/);
  });
  it("formats with thousands separator", () => {
    expect(formatKES(123450)).toMatch(/KES\s?1,234\.50/);
  });
  it("handles zero", () => {
    expect(formatKES(0)).toMatch(/KES\s?0\.00/);
  });
  it("handles non-finite gracefully", () => {
    expect(formatKES(NaN)).toMatch(/KES\s?0\.00/);
  });
});

describe("parseKESToCents", () => {
  it("parses plain decimal", () => {
    expect(parseKESToCents("50")).toBe(5000);
    expect(parseKESToCents("50.5")).toBe(5050);
  });
  it("strips thousands separator", () => {
    expect(parseKESToCents("1,234.50")).toBe(123450);
  });
  it("returns null for empty/garbage", () => {
    expect(parseKESToCents("")).toBeNull();
    expect(parseKESToCents("abc")).toBeNull();
  });
  it("rounds to nearest cent", () => {
    expect(parseKESToCents("0.005")).toBe(1);
    expect(parseKESToCents("0.004")).toBe(0);
  });
});

describe("weightedAvgCostCents", () => {
  it("computes spec example: 5@80 + 10@100 → 93.33", () => {
    // 5*80 + 10*100 = 400 + 1000 = 1400 / 15 = 93.33 → 9333 cents
    expect(weightedAvgCostCents(5, 8000, 10, 10000)).toBe(9333);
  });
  it("returns incoming cost when no existing stock", () => {
    expect(weightedAvgCostCents(0, 0, 10, 5000)).toBe(5000);
  });
  it("returns 0 when both quantities zero", () => {
    expect(weightedAvgCostCents(0, 0, 0, 0)).toBe(0);
  });
  it("rejects negative quantities", () => {
    expect(() => weightedAvgCostCents(-1, 100, 5, 200)).toThrow();
  });
});

describe("marginPercent", () => {
  it("computes a normal margin", () => {
    // price 10000, cost 7500 → 25.00%
    expect(marginPercent(10000, 7500)).toBe(25);
  });
  it("returns 0 when price is 0", () => {
    expect(marginPercent(0, 100)).toBe(0);
  });
  it("can be negative", () => {
    expect(marginPercent(8000, 10000)).toBe(-25);
  });
});
