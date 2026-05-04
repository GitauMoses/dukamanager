export const dynamic = "force-dynamic";

import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { stockMovements } from "@/db/schema";
import { getProduct } from "@/lib/catalog";
import { formatKES, marginPercent } from "@/lib/money";
import { Badge } from "@/components/ui/badge";
import { fmtNairobi } from "@/lib/dates";
import { ProductEditForm } from "./edit-form";
import { AdjustStockForm } from "./adjust-form";
import { DeleteProductButton } from "./delete-button";

export default async function ProductPage({ params }: { params: { id: string } }) {
  const [product, movements] = await Promise.all([
    getProduct(params.id),
    db
      .select()
      .from(stockMovements)
      .where(eq(stockMovements.productId, params.id))
      .orderBy(desc(stockMovements.createdAt))
      .limit(50),
  ]);

  if (!product) notFound();

  const margin = marginPercent(product.priceCents, product.costCents);
  const isLow =
    product.lowStockThreshold != null &&
    product.stockQty <= product.lowStockThreshold;

  return (
    <div className="pt-6 md:pt-12 max-w-3xl space-y-14">
      <header className="space-y-3">
        <p className="text-[11px] uppercase tracking-[0.22em] text-muted">
          {product.category} · {product.sku}
        </p>
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <h1 className="display text-4xl md:text-5xl tracking-tightest">
            {product.name}
            {product.isArchived && (
              <Badge variant="muted" className="ml-3 align-middle">Archived</Badge>
            )}
          </h1>
          {isLow && <Badge variant="warn">Low stock</Badge>}
        </div>

        <div className="grid grid-cols-4 hairline-t mt-4">
          {[
            { label: "Stock", value: product.stockQty },
            { label: "Cost", value: formatKES(product.costCents) },
            { label: "Price", value: formatKES(product.priceCents) },
            { label: "Margin", value: `${margin}%` },
          ].map(({ label, value }) => (
            <div key={label} className="hairline-b py-5 md:px-4 md:[&:not(:last-child)]:hairline-r">
              <p className="text-[11px] uppercase tracking-[0.18em] text-muted mb-1">{label}</p>
              <p className="display num text-2xl tracking-tightest">{value}</p>
            </div>
          ))}
        </div>
      </header>

      {/* Edit form */}
      <section className="space-y-4">
        <p className="text-[11px] uppercase tracking-[0.22em] text-muted">Edit</p>
        <ProductEditForm product={product} />
      </section>

      {/* Adjust stock */}
      <section className="space-y-4">
        <p className="text-[11px] uppercase tracking-[0.22em] text-muted">Manual adjustment</p>
        <AdjustStockForm productId={product.id} />
      </section>

      {/* Danger zone */}
      <section className="space-y-4 rounded-2xl border border-clay-200 dark:border-clay-800 p-6">
        <p className="text-[11px] uppercase tracking-[0.22em] text-clay-500">Danger zone</p>
        <p className="text-xs text-muted">Products with sales history cannot be deleted — use Archive instead.</p>
        <DeleteProductButton id={product.id} />
      </section>

      {/* Movements log */}
      <section className="space-y-4">
        <p className="text-[11px] uppercase tracking-[0.22em] text-muted">
          Recent movements
        </p>
        <div className="hairline-t">
          {movements.length === 0 && (
            <p className="py-6 text-sm text-muted">No movements yet.</p>
          )}
          {movements.map((m) => (
            <div key={m.id} className="grid grid-cols-12 gap-3 hairline-b py-3 items-center">
              <div className="col-span-5">
                <p className="text-sm font-medium capitalize">{m.reason.replace("_", " ")}</p>
                {m.note && <p className="text-xs text-muted">{m.note}</p>}
              </div>
              <div className="col-span-3 text-right">
                <span
                  className={`num text-sm font-medium ${
                    m.delta > 0 ? "text-lime-700 dark:text-lime-400" : "text-clay-500"
                  }`}
                >
                  {m.delta > 0 ? "+" : ""}
                  {m.delta}
                </span>
              </div>
              <div className="col-span-4 text-right text-xs text-muted">
                {fmtNairobi(m.createdAt)}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
