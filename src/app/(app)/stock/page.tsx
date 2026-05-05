"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { ArrowUpRight, Plus, PackagePlus, Package, RefreshCw } from "lucide-react";
import { formatKES, marginPercent } from "@/lib/money";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty";
import type { Product } from "@/lib/catalog";

export default function StockPage() {
  const [items, setItems] = useState<Product[] | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/stock", { cache: "no-store" });
      setItems(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const onFocus = () => load();
    const onVisible = () => { if (!document.hidden) load(); };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  return (
    <div className="pt-6 md:pt-12 space-y-8">
      <header className="space-y-4">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-muted mb-1">Catalog</p>
            <h1 className="display text-5xl md:text-6xl tracking-tightest">Stock<em>.</em></h1>
          </div>
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="flex items-center gap-1.5 text-xs text-muted hover:text-[var(--fg)] transition-colors pb-2 disabled:opacity-40"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            {loading ? "Loading…" : "Refresh"}
          </button>
        </div>

        <div className="flex gap-2 flex-wrap">
          <Link href="/stock/new" className="flex-1 md:flex-none inline-flex h-11 items-center justify-center gap-2 rounded-2xl accent-bg px-5 text-sm font-medium">
            <Plus className="h-4 w-4" /> New product
          </Link>
          <Link href="/stock/restock" className="flex-1 md:flex-none inline-flex h-11 items-center justify-center gap-2 rounded-2xl border hairline px-5 text-sm hover:surface transition-colors">
            <PackagePlus className="h-4 w-4" /> Restock
          </Link>
          <Link href="/stock/repack" className="flex-1 md:flex-none inline-flex h-11 items-center justify-center gap-2 rounded-2xl border hairline px-5 text-sm hover:surface transition-colors">
            <Package className="h-4 w-4" /> Repack
          </Link>
        </div>
      </header>

      {/* Loading skeleton */}
      {loading && !items && (
        <div className="space-y-3 animate-pulse">
          {[1,2,3,4].map(i => <div key={i} className="h-14 rounded-xl bg-[var(--bg-elev)]" />)}
        </div>
      )}

      {items && items.length === 0 && (
        <EmptyState
          title="No products yet."
          hint="Start by adding your first item."
          action={
            <Link href="/stock/new" className="inline-flex items-center gap-2 rounded-full accent-bg px-5 py-2 text-sm font-medium">
              Add product <ArrowUpRight className="h-4 w-4" />
            </Link>
          }
        />
      )}

      {items && items.length > 0 && (
        <>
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
                <Link key={p.id} href={`/stock/${p.id}`}
                  className="flex md:grid md:grid-cols-12 items-center gap-3 hairline-b px-1 py-4 hover:bg-[var(--bg-elev)] active:bg-[var(--bg-elev)] transition-colors">
                  <div className="flex-1 min-w-0 md:col-span-5">
                    <p className="truncate font-medium text-sm">{p.name}</p>
                    <p className="text-xs text-muted truncate mt-0.5">{p.category}</p>
                  </div>
                  <div className="flex items-center gap-3 md:hidden">
                    <div className="text-right">
                      <p className="num text-sm font-medium">{p.stockQty}</p>
                      {low && <Badge variant="warn" className="text-[10px] px-1.5 py-0">Low</Badge>}
                    </div>
                    <p className="num text-sm font-semibold w-16 text-right">{formatKES(p.priceCents)}</p>
                  </div>
                  <div className="hidden md:block md:col-span-2 text-right num text-sm">
                    {p.stockQty}{low && <Badge variant="warn" className="ml-2">Low</Badge>}
                  </div>
                  <div className="hidden md:block md:col-span-2 text-right num text-sm text-muted">{formatKES(p.costCents)}</div>
                  <div className="hidden md:block md:col-span-2 text-right num text-sm">{formatKES(p.priceCents)}</div>
                  <div className="hidden md:block md:col-span-1 text-right num text-xs text-muted">{margin}%</div>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
