"use server";

import { revalidateTag } from "next/cache";
import { z } from "zod";
import { eq, sql, and, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { sales, saleItems, payments, products, stockMovements } from "@/db/schema";
import { CACHE_TAGS } from "@/lib/cache-tags";

const saleItemSchema = z.object({
  productId: z.string().uuid(),
  qty: z.coerce.number().int().positive(),
  unitPriceCents: z.coerce.number().int().min(0),
  unitCostCents: z.coerce.number().int().min(0),
});

const saleSchema = z.object({
  clientId: z.string().uuid(),
  customerId: z.string().uuid().optional().nullable(),
  items: z.array(saleItemSchema).min(1),
  paymentMethod: z.enum(["cash", "mpesa_pochi", "split", "credit"]),
  cashAmountCents: z.coerce.number().int().min(0).optional().default(0),
  mpesaAmountCents: z.coerce.number().int().min(0).optional().default(0),
  mpesaCode: z.string().optional().nullable(),
  deviceLabel: z.string().optional().default("unknown"),
  note: z.string().optional().nullable(),
});

export async function createSale(payload: unknown) {
  const data = saleSchema.parse(payload);

  // Check for duplicate (idempotency on clientId)
  const existing = await db
    .select({ id: sales.id })
    .from(sales)
    .where(eq(sales.clientId, data.clientId))
    .limit(1);
  if (existing.length) return { id: existing[0].id, duplicate: true };

  // Stock availability check — prevent going negative
  const stockRows = await db
    .select({ id: products.id, name: products.name, stockQty: products.stockQty })
    .from(products)
    .where(inArray(products.id, data.items.map((i) => i.productId)));
  const stockMap = Object.fromEntries(stockRows.map((r) => [r.id, r]));
  for (const item of data.items) {
    const prod = stockMap[item.productId];
    if (prod && prod.stockQty < item.qty) {
      throw new Error(`Insufficient stock for "${prod.name}" — only ${prod.stockQty} left`);
    }
  }

  const subtotal = data.items.reduce((s, i) => s + i.qty * i.unitPriceCents, 0);
  const costBasis = data.items.reduce((s, i) => s + i.qty * i.unitCostCents, 0);
  const expectedProfit = subtotal - costBasis;

  let paymentStatus: "paid" | "partial" | "credit_unpaid" = "paid";
  if (data.paymentMethod === "credit") paymentStatus = "credit_unpaid";
  else if (data.paymentMethod === "split") paymentStatus = "partial";
  // M-PESA without code is still considered paid (code is just confirmation reference)

  // Insert sale
  const [sale] = await db
    .insert(sales)
    .values({
      clientId: data.clientId,
      customerId: data.customerId ?? null,
      subtotalCents: subtotal,
      totalCents: subtotal,
      costBasisCents: costBasis,
      expectedProfitCents: expectedProfit,
      paymentStatus,
      createdByDevice: data.deviceLabel,
      syncedAt: new Date(),
    })
    .returning({ id: sales.id });

  // Insert sale items + decrement stock — all items in parallel
  await Promise.all(
    data.items.map(async (item) => {
      await db.insert(saleItems).values({
        saleId: sale.id,
        productId: item.productId,
        qty: item.qty,
        unitPriceCents: item.unitPriceCents,
        unitCostCents: item.unitCostCents,
        lineTotalCents: item.qty * item.unitPriceCents,
      });
      await Promise.all([
        db.update(products).set({
          stockQty: sql`${products.stockQty} - ${item.qty}`,
          updatedAt: new Date(),
        }).where(eq(products.id, item.productId)),
        db.insert(stockMovements).values({
          productId: item.productId,
          delta: -item.qty,
          reason: "sale",
          referenceId: sale.id,
          costCentsAtTime: item.unitCostCents,
        }),
      ]);
    })
  );

  // Insert payment records
  if (data.paymentMethod === "cash") {
    await db.insert(payments).values({
      saleId: sale.id,
      customerId: data.customerId ?? null,
      method: "cash",
      amountCents: subtotal,
      confirmedAt: new Date(),
      confirmationSource: "cash",
    });
  } else if (data.paymentMethod === "mpesa_pochi") {
    await db.insert(payments).values({
      saleId: sale.id,
      customerId: data.customerId ?? null,
      method: "mpesa_pochi",
      amountCents: subtotal,
      mpesaCode: data.mpesaCode ?? null,
      confirmedAt: data.mpesaCode ? new Date() : null,
      confirmationSource: data.mpesaCode ? "manual" : null,
    });
  } else if (data.paymentMethod === "split") {
    if ((data.cashAmountCents ?? 0) > 0) {
      await db.insert(payments).values({
        saleId: sale.id,
        customerId: data.customerId ?? null,
        method: "cash",
        amountCents: data.cashAmountCents!,
        confirmedAt: new Date(),
        confirmationSource: "cash",
      });
    }
    if ((data.mpesaAmountCents ?? 0) > 0) {
      await db.insert(payments).values({
        saleId: sale.id,
        customerId: data.customerId ?? null,
        method: "mpesa_pochi",
        amountCents: data.mpesaAmountCents!,
        mpesaCode: data.mpesaCode ?? null,
        confirmedAt: data.mpesaCode ? new Date() : null,
        confirmationSource: data.mpesaCode ? "manual" : null,
      });
    }
  } else if (data.paymentMethod === "credit") {
    await db.insert(payments).values({
      saleId: sale.id,
      customerId: data.customerId ?? null,
      method: "credit",
      amountCents: subtotal,
      confirmedAt: null,
    });
  }

  revalidateTag(CACHE_TAGS.catalog);
  revalidateTag(CACHE_TAGS.sales);
  // If this was a credit sale, bust the customer's cached page so it reflects immediately
  if (data.customerId) {
    revalidateTag(CACHE_TAGS.customers);
    revalidateTag(CACHE_TAGS.customer(data.customerId));
  }

  return { id: sale.id, duplicate: false, profitCents: expectedProfit, totalCents: subtotal };
}

// Delete a sale (reverses stock, removes payment records)
export async function deleteSale(payload: { saleId: string }) {
  const saleId = z.string().uuid().parse(payload.saleId);
  // Restore stock from sale items
  const items = await db.select().from(saleItems).where(eq(saleItems.saleId, saleId));
  await Promise.all(
    items.map((item) =>
      db.update(products).set({
        stockQty: sql`${products.stockQty} + ${item.qty}`,
        updatedAt: new Date(),
      }).where(eq(products.id, item.productId))
    )
  );
  // Delete cascades (payments, saleItems via FK) — if not, delete manually
  await db.delete(saleItems).where(eq(saleItems.saleId, saleId));
  await db.delete(payments).where(eq(payments.saleId, saleId));
  await db.delete(stockMovements).where(eq(stockMovements.referenceId, saleId));
  await db.delete(sales).where(eq(sales.id, saleId));
  revalidateTag(CACHE_TAGS.catalog);
  revalidateTag(CACHE_TAGS.sales);
}

// Confirm an M-PESA payment manually
const confirmSchema = z.object({ paymentId: z.string().uuid(), mpesaCode: z.string().optional() });
export async function confirmMpesaPayment(payload: unknown) {
  const { paymentId, mpesaCode } = confirmSchema.parse(payload);
  await db
    .update(payments)
    .set({ confirmedAt: new Date(), confirmationSource: "manual", mpesaCode: mpesaCode ?? null })
    .where(eq(payments.id, paymentId));

  // Check if sale is now fully paid
  const [payment] = await db.select().from(payments).where(eq(payments.id, paymentId)).limit(1);
  if (payment?.saleId) {
    const [sale] = await db.select().from(sales).where(eq(sales.id, payment.saleId)).limit(1);
    if (sale) {
      const confirmedPayments = await db
        .select({ amt: payments.amountCents })
        .from(payments)
        .where(
          and(
            eq(payments.saleId, sale.id),
            sql`${payments.method} != 'credit'`,
            sql`${payments.confirmedAt} is not null`
          )
        );
      const confirmedTotal = confirmedPayments.reduce((s, p) => s + p.amt, 0);
      if (confirmedTotal >= sale.totalCents) {
        await db
          .update(sales)
          .set({ paymentStatus: "paid" })
          .where(eq(sales.id, sale.id));
      }
    }
  }
  revalidateTag(CACHE_TAGS.sales);
}
