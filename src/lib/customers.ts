import { unstable_cache } from "next/cache";
import { and, asc, desc, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { customers, payments, sales } from "@/db/schema";
import { CACHE_TAGS } from "./cache-tags";

export type Customer = typeof customers.$inferSelect;

export const listCustomers = unstable_cache(
  async () => {
    return db.select().from(customers).orderBy(asc(customers.name));
  },
  ["customers-list"],
  { tags: [CACHE_TAGS.customers], revalidate: 3600 }
);

export async function searchCustomers(q: string, limit = 20) {
  const term = `%${q.trim()}%`;
  return db
    .select()
    .from(customers)
    .where(
      or(
        ilike(customers.name, term),
        ilike(customers.alias, term),
        ilike(customers.nationalId, term),
        sql`${customers.phones}::text ilike ${term}`
      )
    )
    .orderBy(asc(customers.name))
    .limit(limit);
}

export const getCustomer = (id: string) =>
  unstable_cache(
    async () => {
      const [row] = await db.select().from(customers).where(eq(customers.id, id)).limit(1);
      return row ?? null;
    },
    [`customer-${id}`],
    { tags: [CACHE_TAGS.customer(id)], revalidate: 3600 }
  )();

/**
 * Outstanding credit balance for a customer = sum of credit-unpaid sale totals
 * minus sum of confirmed non-credit payments applied (FIFO).
 *
 * Implemented as: open balance = sum of credit-marked sales totals - sum of
 * confirmed payments where customer_id = X AND method != 'credit'.
 *
 * For per-sale balance use `salePaidAmount`.
 */
export async function customerCreditBalanceCents(customerId: string): Promise<number> {
  const [openSales] = await db
    .select({ total: sql<number>`coalesce(sum(${sales.totalCents}),0)::int` })
    .from(sales)
    .where(
      and(eq(sales.customerId, customerId), eq(sales.paymentStatus, "credit_unpaid"))
    );
  const [partial] = await db
    .select({ total: sql<number>`coalesce(sum(${sales.totalCents}),0)::int` })
    .from(sales)
    .where(and(eq(sales.customerId, customerId), eq(sales.paymentStatus, "partial")));
  const [paid] = await db
    .select({ total: sql<number>`coalesce(sum(${payments.amountCents}),0)::int` })
    .from(payments)
    .where(
      and(
        eq(payments.customerId, customerId),
        sql`${payments.method} != 'credit'`,
        sql`${payments.confirmedAt} is not null`
      )
    );
  return (openSales?.total ?? 0) + (partial?.total ?? 0) - (paid?.total ?? 0);
}

export async function customerCreditSales(customerId: string) {
  return db
    .select()
    .from(sales)
    .where(
      and(
        eq(sales.customerId, customerId),
        or(eq(sales.paymentStatus, "credit_unpaid"), eq(sales.paymentStatus, "partial"))
      )
    )
    .orderBy(desc(sales.createdAt));
}

export async function customerPayments(customerId: string) {
  return db
    .select()
    .from(payments)
    .where(eq(payments.customerId, customerId))
    .orderBy(desc(payments.createdAt));
}
