import { and, asc, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { products } from "@/db/schema";

export type Product = typeof products.$inferSelect;

export async function listProducts() {
  return db
    .select()
    .from(products)
    .where(eq(products.isArchived, false))
    .orderBy(asc(products.name));
}

export async function getProduct(id: string) {
  const [row] = await db.select().from(products).where(eq(products.id, id)).limit(1);
  return row ?? null;
}

/** Search by name or barcode */
export async function searchProducts(q: string, limit = 20) {
  const term = `%${q.trim()}%`;
  return db
    .select()
    .from(products)
    .where(
      and(
        eq(products.isArchived, false),
        or(ilike(products.name, term), ilike(products.barcode, term), ilike(products.sku, term))
      )
    )
    .orderBy(asc(products.name))
    .limit(limit);
}

export async function findByBarcode(barcode: string) {
  const [row] = await db
    .select()
    .from(products)
    .where(and(eq(products.barcode, barcode), eq(products.isArchived, false)))
    .limit(1);
  return row ?? null;
}

/** Distinct categories — used for autocomplete in the new-product form. */
export async function listCategories() {
  const rows = await db
    .selectDistinct({ category: products.category })
    .from(products)
    .where(eq(products.isArchived, false));
  return rows.map((r) => r.category).filter(Boolean).sort();
}

/** Count products for SKU generator. */
export async function countProducts() {
  const [row] = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(products);
  return row?.c ?? 0;
}
