/**
 * Stock math. All money in cents, all weights in grams.
 * See spec §5 for the rules these implement.
 */

import { weightedAvgCostCents } from "./money";
export { weightedAvgCostCents };

/**
 * Allocate a parent product's cost across child repack sizes by weight ratio.
 *
 *   parent: 1 sack of 50,000g for 650,000 cents (cost/g = 13)
 *   children: [{1000g}, {500g}, {250g}]
 *   →           [13000,    6500,    3250] cents/unit
 */
export function allocateRepackCost(
  parentTotalCostCents: number,
  parentTotalGrams: number,
  childWeights: number[]
): number[] {
  if (parentTotalGrams <= 0) throw new Error("parent total grams must be > 0");
  return childWeights.map((g) =>
    Math.round((parentTotalCostCents * g) / parentTotalGrams)
  );
}

/**
 * Per-piece cost when a packet of N pieces was bought for a price.
 *   100 cents / 12 pieces → 8.33 → 833 cents/piece
 */
export function loosePackPieceCost(
  packetCostCents: number,
  piecesPerPack: number
): number {
  if (piecesPerPack <= 0) return 0;
  return Math.round(packetCostCents / piecesPerPack);
}

/**
 * Total grams produced by a list of (qty × per-unit-grams) child outputs.
 * Used to validate that a repack accounts for all the parent stock.
 */
export function totalGramsProduced(
  outputs: { qty: number; gramsPerUnit: number }[]
): number {
  return outputs.reduce((s, o) => s + o.qty * o.gramsPerUnit, 0);
}

/** Returns true when `totalGramsProduced` is within `tolerancePct` of expected. */
export function withinRepackTolerance(
  produced: number,
  expected: number,
  tolerancePct = 2
): boolean {
  if (expected <= 0) return false;
  const diff = Math.abs(produced - expected);
  return (diff / expected) * 100 <= tolerancePct;
}

/**
 * Sum line totals for a sale or family consumption.
 */
export function sumLineTotals(items: { qty: number; unitPriceCents: number }[]): number {
  return items.reduce((s, i) => s + i.qty * i.unitPriceCents, 0);
}

export function sumCostBasis(items: { qty: number; unitCostCents: number }[]): number {
  return items.reduce((s, i) => s + i.qty * i.unitCostCents, 0);
}

/** Generate a SKU like "SUGAR-1KG-0001" from name + a counter. */
export function makeSku(name: string, suffix: number): string {
  const slug = name
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 20);
  return `${slug}-${String(suffix).padStart(4, "0")}`;
}
