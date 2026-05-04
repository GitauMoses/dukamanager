"use server";

import { revalidateTag } from "next/cache";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import {
  products,
  purchases,
  purchaseItems,
  stockMovements,
  productBatches,
  repacks,
  repackOutputs,
  saleItems,
  familyConsumptionItems,
} from "@/db/schema";
import { CACHE_TAGS } from "@/lib/cache-tags";
import {
  weightedAvgCostCents,
  allocateRepackCost,
  loosePackPieceCost,
  makeSku,
} from "@/lib/stock";
import { countProducts } from "@/lib/catalog";

// ──────────────────────────────────────────────────────────
// New product
// ──────────────────────────────────────────────────────────

const newProductSchema = z.object({
  name: z.string().min(1).max(120),
  barcode: z.string().trim().optional().transform((v) => (v ? v : null)),
  category: z.string().min(1).max(60),
  unitType: z.enum(["each", "repack", "loose_pack"]),
  // Accept KES (whole numbers), convert to cents
  cost: z.coerce.number().min(0).transform((v) => Math.round(v * 100)),
  price: z.coerce.number().min(0).transform((v) => Math.round(v * 100)),
  stockQty: z.coerce.number().int().min(0),
  lowStockThreshold: z
    .union([z.coerce.number().int().min(0), z.literal("").transform(() => null)])
    .optional()
    .transform((v) => (typeof v === "number" ? v : null)),
  expiryTracking: z.coerce.boolean().optional().default(false),
  // repack child fields
  parentProductId: z.string().uuid().optional().or(z.literal("").transform(() => undefined)),
  repackWeightGrams: z.coerce.number().int().positive().optional(),
  // loose-pack
  piecesPerPack: z.coerce.number().int().positive().optional(),
});

export async function createProduct(formData: FormData) {
  const raw = Object.fromEntries(formData.entries());
  const parsed = newProductSchema.parse(raw);
  const counter = (await countProducts()) + 1;
  const sku = makeSku(parsed.name, counter);

  await db.insert(products).values({
    sku,
    name: parsed.name,
    barcode: parsed.barcode,
    category: parsed.category,
    unitType: parsed.unitType,
    costCents: parsed.cost,
    priceCents: parsed.price,
    stockQty: parsed.stockQty,
    lowStockThreshold: parsed.lowStockThreshold,
    expiryTracking: parsed.expiryTracking,
    parentProductId: parsed.parentProductId ?? null,
    repackWeightGrams: parsed.repackWeightGrams ?? null,
    piecesPerPack: parsed.piecesPerPack ?? null,
  });

  revalidateTag(CACHE_TAGS.catalog);
  redirect("/stock");
}

// ──────────────────────────────────────────────────────────
// Update product (name, price, threshold, expiry tracking, archive)
// ──────────────────────────────────────────────────────────

const updateSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  category: z.string().min(1),
  price: z.coerce.number().min(0).transform((v) => Math.round(v * 100)),
  lowStockThreshold: z
    .union([z.coerce.number().int().min(0), z.literal("").transform(() => null)])
    .optional()
    .transform((v) => (typeof v === "number" ? v : null)),
  expiryTracking: z.coerce.boolean().optional().default(false),
  isArchived: z.coerce.boolean().optional().default(false),
});

export async function updateProduct(formData: FormData) {
  const data = updateSchema.parse(Object.fromEntries(formData.entries()));
  await db
    .update(products)
    .set({
      name: data.name,
      category: data.category,
      priceCents: data.price,
      lowStockThreshold: data.lowStockThreshold,
      expiryTracking: data.expiryTracking,
      isArchived: data.isArchived,
      updatedAt: new Date(),
    })
    .where(eq(products.id, data.id));
  revalidateTag(CACHE_TAGS.catalog);
  revalidateTag(CACHE_TAGS.catalogProduct(data.id));
}

// ──────────────────────────────────────────────────────────
// Restock — record a purchase, weighted-avg cost, write movements
// ──────────────────────────────────────────────────────────

const restockItemSchema = z.object({
  productId: z.string().uuid(),
  qty: z.coerce.number().int().positive(),
  unitCostCents: z.coerce.number().int().min(0),
  expiryDate: z.string().optional().transform((v) => (v ? v : null)),
});

const restockSchema = z.object({
  supplierName: z.string().optional().transform((v) => v || null),
  note: z.string().optional().transform((v) => v || null),
  items: z.array(restockItemSchema).min(1),
});

export async function recordRestock(payload: unknown) {
  const data = restockSchema.parse(payload);
  const totalCost = data.items.reduce((s, i) => s + i.qty * i.unitCostCents, 0);

  // Insert purchase
  const [purchase] = await db
    .insert(purchases)
    .values({
      supplierName: data.supplierName,
      totalCostCents: totalCost,
      note: data.note,
    })
    .returning({ id: purchases.id });

  for (const item of data.items) {
    // Snapshot existing stock + cost for weighted-avg
    const [existing] = await db
      .select({
        stockQty: products.stockQty,
        costCents: products.costCents,
        unitType: products.unitType,
        piecesPerPack: products.piecesPerPack,
        expiryTracking: products.expiryTracking,
      })
      .from(products)
      .where(eq(products.id, item.productId))
      .limit(1);
    if (!existing) continue;

    let qtyDelta = item.qty;
    let unitCost = item.unitCostCents;

    // For loose-pack child SKU: receiving N packets translates to N*piecesPerPack units
    // The `qty` we get from the form is interpreted as packets when piecesPerPack is set
    // and input field is named accordingly. We trust the caller to pre-multiply for now.

    const newCost = weightedAvgCostCents(
      existing.stockQty,
      existing.costCents,
      qtyDelta,
      unitCost
    );
    const newQty = existing.stockQty + qtyDelta;

    await db
      .update(products)
      .set({ stockQty: newQty, costCents: newCost, updatedAt: new Date() })
      .where(eq(products.id, item.productId));

    await db.insert(purchaseItems).values({
      purchaseId: purchase.id,
      productId: item.productId,
      qty: qtyDelta,
      unitCostCents: unitCost,
      expiryDate: item.expiryDate,
    });

    await db.insert(stockMovements).values({
      productId: item.productId,
      delta: qtyDelta,
      reason: "purchase",
      referenceId: purchase.id,
      costCentsAtTime: unitCost,
      note: data.supplierName ? `Restock: ${data.supplierName}` : null,
    });

    if (existing.expiryTracking && item.expiryDate) {
      await db.insert(productBatches).values({
        productId: item.productId,
        qtyReceived: qtyDelta,
        qtyRemaining: qtyDelta,
        expiryDate: item.expiryDate,
      });
    }
  }

  revalidateTag(CACHE_TAGS.catalog);
}

// ──────────────────────────────────────────────────────────
// Repack — break parent into children, allocate cost by weight
// ──────────────────────────────────────────────────────────

const repackOutputSchema = z.object({
  childProductId: z.string().uuid(),
  qtyProduced: z.coerce.number().int().positive(),
});

const repackSchema = z.object({
  parentProductId: z.string().uuid(),
  parentQtyConsumed: z.coerce.number().int().positive(),
  outputs: z.array(repackOutputSchema).min(1),
});

export async function recordRepack(payload: unknown) {
  const data = repackSchema.parse(payload);

  const [parent] = await db
    .select()
    .from(products)
    .where(eq(products.id, data.parentProductId))
    .limit(1);
  if (!parent) throw new Error("Parent product not found");
  if (parent.unitType !== "repack" && !parent.repackWeightGrams) {
    // The parent is a bulk product — its repackWeightGrams holds the bulk weight.
    // If it's not set, we can't allocate.
    throw new Error("Parent product is missing repack_weight_grams");
  }
  const parentTotalGrams = (parent.repackWeightGrams ?? 0) * data.parentQtyConsumed;
  const parentCostCents = parent.costCents * data.parentQtyConsumed;

  // Look up each child's per-unit grams to allocate costs by weight
  const children = await Promise.all(
    data.outputs.map(async (o) => {
      const [c] = await db
        .select()
        .from(products)
        .where(eq(products.id, o.childProductId))
        .limit(1);
      if (!c || !c.repackWeightGrams) {
        throw new Error(`Child product ${o.childProductId} is missing repack weight`);
      }
      return { ...o, gramsPerUnit: c.repackWeightGrams, current: c };
    })
  );

  // Cost allocation: cost per gram × child grams × qty -> per-unit, weighted-avg into child
  const costPerGram = parentCostCents / parentTotalGrams;

  const [repack] = await db
    .insert(repacks)
    .values({
      parentProductId: parent.id,
      parentQtyConsumed: data.parentQtyConsumed,
      parentCostCents,
    })
    .returning({ id: repacks.id });

  // Decrement parent stock
  await db
    .update(products)
    .set({
      stockQty: parent.stockQty - data.parentQtyConsumed,
      updatedAt: new Date(),
    })
    .where(eq(products.id, parent.id));

  await db.insert(stockMovements).values({
    productId: parent.id,
    delta: -data.parentQtyConsumed,
    reason: "repack_out",
    referenceId: repack.id,
    costCentsAtTime: parent.costCents,
    note: "Repack into children",
  });

  for (const c of children) {
    const childUnitCost = Math.round(costPerGram * c.gramsPerUnit);
    const newCost = weightedAvgCostCents(
      c.current.stockQty,
      c.current.costCents,
      c.qtyProduced,
      childUnitCost
    );
    const newQty = c.current.stockQty + c.qtyProduced;

    await db
      .update(products)
      .set({ stockQty: newQty, costCents: newCost, updatedAt: new Date() })
      .where(eq(products.id, c.current.id));

    await db.insert(repackOutputs).values({
      repackId: repack.id,
      childProductId: c.current.id,
      qtyProduced: c.qtyProduced,
      costCentsPerUnit: childUnitCost,
    });

    await db.insert(stockMovements).values({
      productId: c.current.id,
      delta: c.qtyProduced,
      reason: "repack_in",
      referenceId: repack.id,
      costCentsAtTime: childUnitCost,
      note: `Repack from ${parent.name}`,
    });
  }

  revalidateTag(CACHE_TAGS.catalog);
}

// ──────────────────────────────────────────────────────────
// Delete product — only if it has no sale history
// ──────────────────────────────────────────────────────────
export async function deleteProduct(formData: FormData) {
  const id = z.string().uuid().parse(formData.get("id"));

  // Block delete if product has been sold (financial record integrity)
  const [hasSale] = await db
    .select({ id: saleItems.id })
    .from(saleItems)
    .where(eq(saleItems.productId, id))
    .limit(1);
  if (hasSale) {
    throw new Error("Cannot delete a product that has been sold. Archive it instead.");
  }

  // Delete all FK-restricted child records in dependency order
  await db.delete(stockMovements).where(eq(stockMovements.productId, id));
  await db.delete(purchaseItems).where(eq(purchaseItems.productId, id));
  // repackOutputs referencing this as a child
  await db.delete(repackOutputs).where(eq(repackOutputs.childProductId, id));
  // repacks where this is the parent — delete outputs first, then repack rows
  const parentRepacks = await db
    .select({ id: repacks.id })
    .from(repacks)
    .where(eq(repacks.parentProductId, id));
  for (const r of parentRepacks) {
    await db.delete(repackOutputs).where(eq(repackOutputs.repackId, r.id));
  }
  await db.delete(repacks).where(eq(repacks.parentProductId, id));
  // familyConsumptionItems
  await db.delete(familyConsumptionItems).where(eq(familyConsumptionItems.productId, id));
  // Finally delete the product
  await db.delete(products).where(eq(products.id, id));
  revalidateTag(CACHE_TAGS.catalog);
  redirect("/stock");
}

// Stock adjustment — manual fix
const adjustSchema = z.object({
  productId: z.string().uuid(),
  delta: z.coerce.number().int(),
  note: z.string().optional().transform((v) => v || null),
});
export async function adjustStock(formData: FormData) {
  const data = adjustSchema.parse(Object.fromEntries(formData.entries()));
  const [p] = await db.select().from(products).where(eq(products.id, data.productId)).limit(1);
  if (!p) return;
  await db
    .update(products)
    .set({ stockQty: p.stockQty + data.delta, updatedAt: new Date() })
    .where(eq(products.id, data.productId));
  await db.insert(stockMovements).values({
    productId: data.productId,
    delta: data.delta,
    reason: "adjustment",
    costCentsAtTime: p.costCents,
    note: data.note,
  });
  revalidateTag(CACHE_TAGS.catalog);
  revalidateTag(CACHE_TAGS.catalogProduct(data.productId));
}
