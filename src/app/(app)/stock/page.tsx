export const revalidate = 300;

import Link from "next/link";
import { ArrowUpRight, Plus } from "lucide-react";
import { listProducts } from "@/lib/catalog";
import { formatKES, marginPercent } from "@/lib/money";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty";

export default async function StockPage() {
  const items = await listProducts();

  return (
    <div className="pt-6 md:pt-12 space-y-10">
      <header className="flex items-end justify-between gap-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-muted mb-2">Catalog</p>
          <h1 className="display text-5xl md:text-6xl tracking-tightest">
            Stock<em>.</em>
          </h1>
        </div>
        <div className="flex gap-2">
          <Link
            href="/stock/restock"
            className="inline-flex h-10 items-center gap-2 rounded-full border hairline px-5 text-sm hover:surface transition-colors"
          >
            Restock
          </Link>
          <Link
            href="/stock/repack"
            className="inline-flex h-10 items-center gap-2 rounded-full border hairline px-5 text-sm hover:surface transition-colors"
          >
            Repack
          </Link>
          <Link
            href="/stock/new"
            className="inline-flex h-10 items-center gap-2 rounded-full accent-bg px-5 text-sm font-medium"
          >
            <Plus className="h-4 w-4" /> New
          </Link>
        </div>
      </header>

      {items.length === 0 ? (
        <EmptyState
          title="No products yet."
          hint="Start by adding your first item — a sack of sugar, a loaf of bread, anything."
          action={
            <Link
              href="/stock/new"
              className="inline-flex items-center gap-2 rounded-full accent-bg px-5 py-2 text-sm font-medium"
            >
              Add product <ArrowUpRight className="h-4 w-4" />
            </Link>
          }
        />
      ) : (
        <div className="hairline-t">
          {items.map((p) => {
            const low =
              p.lowStockThreshold != null && p.stockQty <= p.lowStockThreshold;
            const margin = marginPercent(p.priceCents, p.costCents);
            return (
              <Link
                key={p.id}
                href={`/stock/${p.id}`}
                className="grid grid-cols-12 items-center gap-3 hairline-b px-1 py-4 hover:bg-[var(--bg-elev)] transition-colors"
              >
                <div className="col-span-6 md:col-span-5 min-w-0">
                  <p className="truncate font-medium">{p.name}</p>
                  <p className="text-xs text-muted truncate">
                    {p.category} · {p.sku}
                  </p>
                </div>
                <div className="col-span-3 md:col-span-2 text-right num text-sm">
                  {p.stockQty}
                  {low && (
                    <Badge variant="warn" className="ml-2 hidden md:inline-flex">
                      Low
                    </Badge>
                  )}
                </div>
                <div className="hidden md:block md:col-span-2 text-right num text-sm text-muted">
                  {formatKES(p.costCents)}
                </div>
                <div className="col-span-3 md:col-span-2 text-right num text-sm">
                  {formatKES(p.priceCents)}
                </div>
                <div className="hidden md:block md:col-span-1 text-right num text-xs text-muted">
                  {margin}%
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
