export const dynamic = "force-dynamic";

import Link from "next/link";
import { ArrowUpRight, Plus, PackagePlus, Package } from "lucide-react";
import { listProducts } from "@/lib/catalog";
import { formatKES, marginPercent } from "@/lib/money";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty";

export default async function StockPage() {
  const items = await listProducts();

  return (
    <div className="pt-6 md:pt-12 space-y-8">
      {/* Header — stacks nicely on mobile */}
      <header className="space-y-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-muted mb-1">Catalog</p>
          <h1 className="display text-5xl md:text-6xl tracking-tightest">Stock<em>.</em></h1>
        </div>
        {/* Action buttons — full-width row on mobile */}
        <div className="flex gap-2 flex-wrap">
          <Link
            href="/stock/new"
            className="flex-1 md:flex-none inline-flex h-11 items-center justify-center gap-2 rounded-2xl accent-bg px-5 text-sm font-medium"
          >
            <Plus className="h-4 w-4" /> New product
          </Link>
          <Link
            href="/stock/restock"
            className="flex-1 md:flex-none inline-flex h-11 items-center justify-center gap-2 rounded-2xl border hairline px-5 text-sm hover:surface transition-colors"
          >
            <PackagePlus className="h-4 w-4" /> Restock
          </Link>
          <Link
            href="/stock/repack"
            className="flex-1 md:flex-none inline-flex h-11 items-center justify-center gap-2 rounded-2xl border hairline px-5 text-sm hover:surface transition-colors"
          >
            <Package className="h-4 w-4" /> Repack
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
        <>
          {/* Column headers — desktop only */}
          <div className="hidden md:grid grid-cols-12 gap-3 text-[11px] uppercase tracking-[0.18em] text-muted px-1 pb-1 hairline-b">
            <div className="col-span-5">Product</div>
            <div className="col-span-2 text-right">Stock</div>
            <div className="col-span-2 text-right">Cost</div>
            <div className="col-span-2 text-right">Price</div>
            <div className="col-span-1 text-right">Margin</div>
          </div>
          <div className="hairline-t">
            {items.map((p) => {
              const low = p.lowStockThreshold != null && p.stockQty <= p.lowStockThreshold;
              const margin = marginPercent(p.priceCents, p.costCents);
              return (
                <Link
                  key={p.id}
                  href={`/stock/${p.id}`}
                  className="flex md:grid md:grid-cols-12 items-center gap-3 hairline-b px-1 py-4 hover:bg-[var(--bg-elev)] active:bg-[var(--bg-elev)] transition-colors"
                >
                  {/* Name + category — takes all remaining space on mobile */}
                  <div className="flex-1 min-w-0 md:col-span-5">
                    <p className="truncate font-medium text-sm">{p.name}</p>
                    <p className="text-xs text-muted truncate mt-0.5">{p.category}</p>
                  </div>

                  {/* Mobile: qty + price side by side, low badge inline */}
                  <div className="flex items-center gap-3 md:hidden">
                    <div className="text-right">
                      <p className="num text-sm font-medium">{p.stockQty}</p>
                      {low && <Badge variant="warn" className="text-[10px] px-1.5 py-0">Low</Badge>}
                    </div>
                    <p className="num text-sm font-semibold w-16 text-right">{formatKES(p.priceCents)}</p>
                  </div>

                  {/* Desktop columns */}
                  <div className="hidden md:block md:col-span-2 text-right num text-sm">
                    {p.stockQty}
                    {low && <Badge variant="warn" className="ml-2">Low</Badge>}
                  </div>
                  <div className="hidden md:block md:col-span-2 text-right num text-sm text-muted">
                    {formatKES(p.costCents)}
                  </div>
                  <div className="hidden md:block md:col-span-2 text-right num text-sm">
                    {formatKES(p.priceCents)}
                  </div>
                  <div className="hidden md:block md:col-span-1 text-right num text-xs text-muted">
                    {margin}%
                  </div>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
