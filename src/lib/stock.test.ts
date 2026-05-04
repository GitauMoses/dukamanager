import { describe, it, expect } from "vitest";
import {
  allocateRepackCost,
  loosePackPieceCost,
  totalGramsProduced,
  withinRepackTolerance,
  sumLineTotals,
  sumCostBasis,
  makeSku,
} from "./stock";

describe("allocateRepackCost", () => {
  it("matches the spec example: 50kg sack at 650000 cents", () => {
    // 1kg, 0.5kg, 0.25kg children
    const out = allocateRepackCost(650000, 50000, [1000, 500, 250]);
    expect(out).toEqual([13000, 6500, 3250]);
  });
  it("rejects zero parent grams", () => {
    expect(() => allocateRepackCost(1000, 0, [100])).toThrow();
  });
});

describe("loosePackPieceCost", () => {
  it("12 mandazi at 100c → 8.33 → 833c", () => {
    expect(loosePackPieceCost(10000, 12)).toBe(833);
  });
  it("returns 0 when pieces is 0", () => {
    expect(loosePackPieceCost(100, 0)).toBe(0);
  });
});

describe("totalGramsProduced", () => {
  it("sums qty × grams", () => {
    expect(
      totalGramsProduced([
        { qty: 20, gramsPerUnit: 1000 },
        { qty: 30, gramsPerUnit: 500 },
        { qty: 40, gramsPerUnit: 250 },
      ])
    ).toBe(20000 + 15000 + 10000);
  });
});

describe("withinRepackTolerance", () => {
  it("allows ≤ tolerance", () => {
    expect(withinRepackTolerance(49500, 50000, 2)).toBe(true);
  });
  it("rejects > tolerance", () => {
    expect(withinRepackTolerance(48000, 50000, 2)).toBe(false);
  });
});

describe("sumLineTotals / sumCostBasis", () => {
  it("multiplies and sums", () => {
    const items = [
      { qty: 2, unitPriceCents: 5000, unitCostCents: 4000 },
      { qty: 3, unitPriceCents: 10000, unitCostCents: 8000 },
    ];
    expect(sumLineTotals(items)).toBe(40000);
    expect(sumCostBasis(items)).toBe(32000);
  });
});

describe("makeSku", () => {
  it("normalizes name + counter", () => {
    expect(makeSku("Kabras Sugar 1kg", 1)).toBe("KABRAS-SUGAR-1KG-0001");
    expect(makeSku("  Mandazi piece  ", 42)).toBe("MANDAZI-PIECE-0042");
  });
});
