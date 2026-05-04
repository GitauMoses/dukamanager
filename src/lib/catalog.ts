import { unstable_cache } from "next/cache";
import { and, asc, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { products } from "@/db/schema";
import { CACHE_TAGS } from "./cache-tags";

export type Product = typeof products.$inferSelect;

export const listProducts = unstable_cache(
  async () => {
    return db
      .select()
      .from(products)
      .where(eq(products.isArchived, false))
      .orderBy(asc(products.name));
  },
  ["catalog-list"],
  { tags: [CACHE_TAGS.catalog], revalidate: 3600 }
);

export const getProduct = (id: string) =>
  unstable_cache(
    async () => {
      const [row] = await db.select().from(products).where(eq(products.id, id)).limit(1);
      return row ?? null;
    },
    [`catalog-product-${id}`],
    { tags: [CACHE_TAGS.catalog, CACHE_TAGS.catalogProduct(id)], revalidate: 3600 }
  )();

/** Search by name or barcode — uncached because it's parameter-heavy. */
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
export const listCategories = unstable_cache(
  async () => {
    const rows = await db
      .selectDistinct({ category: products.category })
      .from(products)
      .where(eq(products.isArchived, false));
    return rows.map((r) => r.category).filter(Boolean).sort();
  },
  ["catalog-categories"],
  { tags: [CACHE_TAGS.catalog], revalidate: 3600 }
);

/** Count products for SKU generator. */
export async function countProducts() {
  const [row] = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(products);
  return row?.c ?? 0;
}
