import { and, eq, gte, lt, sql, desc } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { db } from "@/db/client";
import { sales, saleItems, payments, products, mpesaAgentTransactions } from "@/db/schema";
import { nairobiDayBounds } from "./dates";
import { CACHE_TAGS } from "./cache-tags";

// ─── Today stats ─────────────────────────────────────────────────────────────
// Cached 60 s — stale for at most 1 minute; action mutations call revalidateTag
async function _getTodayStats() {
  const { start, end } = nairobiDayBounds();

  // All 8 queries fire in parallel — single round-trip batch to Neon
  const [revenue, expectedProfit, realizedProfit, count, pending, agentVol, lowStock] =
    await Promise.all([
      db
        .select({ total: sql<number>`coalesce(sum(${sales.totalCents}),0)::int` })
        .from(sales)
        .where(
          and(
            gte(sales.createdAt, start),
            lt(sales.createdAt, end),
            sql`${sales.paymentStatus} != 'credit_unpaid'`
          )
        ),
      db
        .select({ total: sql<number>`coalesce(sum(${sales.expectedProfitCents}),0)::int` })
        .from(sales)
        .where(and(gte(sales.createdAt, start), lt(sales.createdAt, end))),
      db
        .select({ total: sql<number>`coalesce(sum(${sales.expectedProfitCents}),0)::int` })
        .from(sales)
        .where(
          and(
            gte(sales.createdAt, start),
            lt(sales.createdAt, end),
            eq(sales.paymentStatus, "paid")
          )
        ),
      db
        .select({ c: sql<number>`count(*)::int` })
        .from(sales)
        .where(and(gte(sales.createdAt, start), lt(sales.createdAt, end))),
      db
        .select({ c: sql<number>`count(*)::int` })
        .from(payments)
        .where(
          and(
            eq(payments.method, "mpesa_pochi"),
            sql`${payments.confirmedAt} is null`,
            gte(payments.createdAt, start)
          )
        ),
      db
        .select({ total: sql<number>`coalesce(sum(${mpesaAgentTransactions.amountCents}),0)::int` })
        .from(mpesaAgentTransactions)
        .where(and(gte(mpesaAgentTransactions.createdAt, start), lt(mpesaAgentTransactions.createdAt, end))),
      db
        .select({ c: sql<number>`count(*)::int` })
        .from(products)
        .where(
          and(
            eq(products.isArchived, false),
            sql`${products.lowStockThreshold} is not null`,
            sql`${products.stockQty} <= ${products.lowStockThreshold}`
          )
        ),
    ]);

  return {
    revenueCents: revenue[0]?.total ?? 0,
    expectedProfitCents: expectedProfit[0]?.total ?? 0,
    realizedProfitCents: realizedProfit[0]?.total ?? 0,
    salesCount: count[0]?.c ?? 0,
    pendingMpesa: pending[0]?.c ?? 0,
    agentVolumeCents: agentVol[0]?.total ?? 0,
    lowStockCount: lowStock[0]?.c ?? 0,
  };
}

export const getTodayStats = unstable_cache(_getTodayStats, ["today-stats"], {
  tags: [CACHE_TAGS.sales, CACHE_TAGS.payments, CACHE_TAGS.agentTx],
  revalidate: 60,
});

// ─── Daily revenue ────────────────────────────────────────────────────────────
// ONE query with date_trunc + GROUP BY instead of N serial queries in a loop.
async function _getDailyRevenue(days: number) {
  const now = new Date();
  const earliest = new Date(now);
  earliest.setDate(earliest.getDate() - (days - 1));
  earliest.setHours(0, 0, 0, 0);

  const rows = await db
    .select({
      day: sql<string>`date_trunc('day', ${sales.createdAt} AT TIME ZONE 'Africa/Nairobi')::date::text`,
      revenue: sql<number>`coalesce(sum(${sales.totalCents}),0)::int`,
      profit: sql<number>`coalesce(sum(${sales.expectedProfitCents}),0)::int`,
    })
    .from(sales)
    .where(gte(sales.createdAt, earliest))
    .groupBy(sql`date_trunc('day', ${sales.createdAt} AT TIME ZONE 'Africa/Nairobi')::date`)
    .orderBy(sql`1`);

  // Build a lookup from date string → row
  const byDay = new Map(rows.map((r) => [r.day, r]));

  // Fill in zero-days so the chart always shows exactly `days` points
  const result: { date: string; revenue: number; profit: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10); // "2026-05-03"
    const row = byDay.get(key);
    result.push({
      date: d.toLocaleDateString("en-KE", { weekday: "short", day: "numeric" }),
      revenue: (row?.revenue ?? 0) / 100,
      profit: (row?.profit ?? 0) / 100,
    });
  }
  return result;
}

export const getDailyRevenue = unstable_cache(
  (days = 7) => _getDailyRevenue(days),
  ["daily-revenue"],
  { tags: [CACHE_TAGS.sales], revalidate: 300 }
);

// ─── Top products ─────────────────────────────────────────────────────────────
async function _getTopProducts(limit: number) {
  return db
    .select({
      name: products.name,
      units: sql<number>`sum(${saleItems.qty})::int`,
      revenue: sql<number>`sum(${saleItems.lineTotalCents})::int`,
    })
    .from(saleItems)
    .innerJoin(products, eq(saleItems.productId, products.id))
    .groupBy(products.id, products.name)
    .orderBy(desc(sql`sum(${saleItems.lineTotalCents})`))
    .limit(limit);
}

export const getTopProducts = unstable_cache(
  (limit = 5) => _getTopProducts(limit),
  ["top-products"],
  { tags: [CACHE_TAGS.sales, CACHE_TAGS.catalog], revalidate: 300 }
);

// ─── Reports page queries (also cached) ───────────────────────────────────────
export const getRecentSales = unstable_cache(
  async (limit = 20) => {
    return db
      .select()
      .from(sales)
      .orderBy(desc(sales.createdAt))
      .limit(limit);
  },
  ["recent-sales"],
  { tags: [CACHE_TAGS.sales], revalidate: 60 }
);

export const getCreditBalances = unstable_cache(
  async () => {
    const { customers } = await import("@/db/schema");
    return db
      .select({
        name: customers.name,
        total: sql<number>`coalesce(sum(${sales.totalCents}),0)::int`,
      })
      .from(sales)
      .innerJoin(customers, eq(sales.customerId, customers.id))
      .where(eq(sales.paymentStatus, "credit_unpaid"))
      .groupBy(customers.id, customers.name)
      .orderBy(desc(sql`sum(${sales.totalCents})`))
      .limit(8);
  },
  ["credit-balances"],
  { tags: [CACHE_TAGS.sales, CACHE_TAGS.customers], revalidate: 120 }
);
