"use server";

import { revalidateTag } from "next/cache";
import { z } from "zod";
import { eq, and, lte, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { customers, payments, sales } from "@/db/schema";
import { CACHE_TAGS } from "@/lib/cache-tags";

const customerSchema = z.object({
  name: z.string().min(1),
  alias: z.string().optional().transform((v) => v || null),
  nationalId: z.string().optional().transform((v) => v || null),
  phones: z.string().optional().transform((v) =>
    v ? v.split(",").map((s) => s.trim()).filter(Boolean) : []
  ),
  isCreditCustomer: z.coerce.boolean().optional().default(false),
  isMpesaCustomer: z.coerce.boolean().optional().default(false),
  note: z.string().optional().transform((v) => v || null),
});

export async function createCustomer(formData: FormData) {
  const data = customerSchema.parse(Object.fromEntries(formData.entries()));
  const [c] = await db
    .insert(customers)
    .values({
      name: data.name,
      alias: data.alias,
      nationalId: data.nationalId,
      phones: data.phones,
      isCreditCustomer: data.isCreditCustomer,
      isMpesaCustomer: data.isMpesaCustomer,
      note: data.note,
    })
    .returning({ id: customers.id });
  revalidateTag(CACHE_TAGS.customers);
  redirect(`/customers/${c.id}`);
}

// Quick create — used inline from the sell screen; returns the new customer
export async function quickCreateCustomer(name: string): Promise<{ id: string; name: string; alias: string | null }> {
  const [c] = await db
    .insert(customers)
    .values({ name: name.trim(), isCreditCustomer: true })
    .returning({ id: customers.id, name: customers.name, alias: customers.alias });
  revalidateTag(CACHE_TAGS.customers);
  return c;
}

export async function updateCustomer(formData: FormData) {
  const id = formData.get("id") as string;
  const data = customerSchema.parse(Object.fromEntries(formData.entries()));
  await db
    .update(customers)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(customers.id, id));
  revalidateTag(CACHE_TAGS.customers);
  revalidateTag(CACHE_TAGS.customer(id));
}

// Record a credit repayment — applied FIFO to oldest unpaid sales
const repaySchema = z.object({
  customerId: z.string().uuid(),
  method: z.enum(["cash", "mpesa_pochi"]),
  amountCents: z.coerce.number().int().positive(),
  mpesaCode: z.string().optional().transform((v) => v || null),
  note: z.string().optional().transform((v) => v || null),
});

export async function recordRepayment(payload: unknown) {
  const data = repaySchema.parse(payload);
  let remaining = data.amountCents;

  // FIFO: oldest unpaid sales first
  const unpaid = await db
    .select()
    .from(sales)
    .where(
      and(
        eq(sales.customerId, data.customerId),
        eq(sales.paymentStatus, "credit_unpaid")
      )
    )
    .orderBy(sales.createdAt);

  for (const sale of unpaid) {
    if (remaining <= 0) break;

    // How much is already paid on this sale?
    const [{ paid }] = await db
      .select({ paid: sql<number>`coalesce(sum(${payments.amountCents}),0)::int` })
      .from(payments)
      .where(
        and(
          eq(payments.saleId, sale.id),
          sql`${payments.method} != 'credit'`,
          sql`${payments.confirmedAt} is not null`
        )
      );

    const owed = sale.totalCents - paid;
    if (owed <= 0) continue;

    const applying = Math.min(remaining, owed);
    remaining -= applying;

    await db.insert(payments).values({
      saleId: sale.id,
      customerId: data.customerId,
      method: data.method,
      amountCents: applying,
      mpesaCode: data.mpesaCode,
      confirmedAt: new Date(),
      confirmationSource: data.method === "cash" ? "cash" : "manual",
      note: data.note,
    });

    // If fully covered, mark sale paid
    if (applying >= owed) {
      await db
        .update(sales)
        .set({ paymentStatus: "paid" })
        .where(eq(sales.id, sale.id));
    }
  }

  // Insert residual as customer-level payment (credit overpayment / floating balance)
  if (remaining > 0) {
    await db.insert(payments).values({
      saleId: null,
      customerId: data.customerId,
      method: data.method,
      amountCents: remaining,
      mpesaCode: data.mpesaCode,
      confirmedAt: new Date(),
      confirmationSource: data.method === "cash" ? "cash" : "manual",
      note: data.note ? `${data.note} (residual)` : "Residual repayment",
    });
  }

  revalidateTag(CACHE_TAGS.customers);
  revalidateTag(CACHE_TAGS.customer(data.customerId));
  revalidateTag(CACHE_TAGS.sales);
}
