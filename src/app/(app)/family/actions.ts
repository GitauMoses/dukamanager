"use server";

import { revalidateTag } from "next/cache";
import { z } from "zod";
import { sql, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { familyConsumptions, familyConsumptionItems, products, stockMovements } from "@/db/schema";
import { CACHE_TAGS } from "@/lib/cache-tags";

const itemSchema = z.object({
  productId: z.string().uuid(),
  qty: z.coerce.number().int().positive(),
  unitPriceCents: z.coerce.number().int().min(0),
  unitCostCents: z.coerce.number().int().min(0),
});

const consumptionSchema = z.object({
  consumedBy: z.string().min(1),
  items: z.array(itemSchema).min(1),
  note: z.string().optional().transform((v) => v || null),
});

export async function recordFamilyConsumption(payload: unknown) {
  const data = consumptionSchema.parse(payload);
  const subtotal = data.items.reduce((s, i) => s + i.qty * i.unitPriceCents, 0);
  const costBasis = data.items.reduce((s, i) => s + i.qty * i.unitCostCents, 0);

  const [fc] = await db
    .insert(familyConsumptions)
    .values({ consumedBy: data.consumedBy, subtotalCents: subtotal, costBasisCents: costBasis, note: data.note })
    .returning({ id: familyConsumptions.id });

  for (const item of data.items) {
    await db.insert(familyConsumptionItems).values({
      consumptionId: fc.id,
      productId: item.productId,
      qty: item.qty,
      unitPriceCents: item.unitPriceCents,
      unitCostCents: item.unitCostCents,
      lineTotalCents: item.qty * item.unitPriceCents,
    });
    await db.update(products).set({ stockQty: sql`${products.stockQty} - ${item.qty}`, updatedAt: new Date() }).where(eq(products.id, item.productId));
    await db.insert(stockMovements).values({
      productId: item.productId,
      delta: -item.qty,
      reason: "family_consumption",
      referenceId: fc.id,
      costCentsAtTime: item.unitCostCents,
      note: `Family: ${data.consumedBy}`,
    });
  }
  revalidateTag(CACHE_TAGS.catalog);
  revalidateTag(CACHE_TAGS.family);
}
