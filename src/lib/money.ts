/**
 * Money is stored as integer cents everywhere (KES × 100).
 * Use these helpers at every boundary; never use floats for money math.
 */

// Use a plain decimal formatter and prepend "KES " ourselves — the en-KE locale
// renders the symbol as "Ksh", but the spec calls for "KES 1,234.50".
const NUM = new Intl.NumberFormat("en-KE", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatKES(cents: number): string {
  if (!Number.isFinite(cents)) return "KES 0.00";
  return `KES ${NUM.format(cents / 100)}`;
}

/** Parse a user-entered shilling amount (e.g. "1,234.50") to integer cents. */
export function parseKESToCents(input: string): number | null {
  const cleaned = input.replace(/[^\d.\-]/g, "");
  if (cleaned === "" || cleaned === "-" || cleaned === ".") return null;
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return null;
  return Math.round(n * 100);
}

export function centsToShillings(cents: number): number {
  return cents / 100;
}

export function shillingsToCents(shillings: number): number {
  return Math.round(shillings * 100);
}

/**
 * Weighted-average cost on restock.
 * existingQty * existingCost + incomingQty * incomingCost / total
 * Returns integer cents (rounded).
 */
export function weightedAvgCostCents(
  existingQty: number,
  existingCostCents: number,
  incomingQty: number,
  incomingCostCents: number
): number {
  if (existingQty < 0 || incomingQty < 0) {
    throw new Error("Quantities must be non-negative");
  }
  const total = existingQty + incomingQty;
  if (total === 0) return 0;
  const numerator =
    existingQty * existingCostCents + incomingQty * incomingCostCents;
  return Math.round(numerator / total);
}

/** Margin as a percentage with 2dp. Returns 0 if price is 0. */
export function marginPercent(priceCents: number, costCents: number): number {
  if (priceCents <= 0) return 0;
  return Math.round(((priceCents - costCents) / priceCents) * 10000) / 100;
}
