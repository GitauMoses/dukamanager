"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Search, Plus, PackagePlus, Package, X, RefreshCw } from "lucide-react";
import { formatKES } from "@/lib/money";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import type { Product } from "@/lib/catalog";

export default function StockPage() {
  const [items, setItems] = useState<Product[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");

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

  const filtered = !items ? [] : q
    ? items.filter(
        (p) =>
          p.name.toLowerCase().includes(q.toLowerCase()) ||
          p.category.toLowerCase().includes(q.toLowerCase()) ||
          p.sku.toLowerCase().includes(q.toLowerCase()) ||
          (p.barcode && p.barcode.includes(q))
      )
    : items;

  return (
    <div className="pt-2">
      <PageHeader
        title="Bidhaa · Stock"
        action={
          <div className="flex items-center gap-2">
            {loading && items && <RefreshCw className="h-3.5 w-3.5 animate-spin text-[var(--fg-muted)]" />}
            <Link href="/stock/new"
              className="inline-flex items-center gap-2 accent-bg rounded-2xl px-4 py-2.5 text-sm font-semibold">
              <Plus className="h-4 w-4" /> Ongeza
            </Link>
          </div>
        }
      />

      {/* Action links */}
      <div className="flex gap-2 mb-4">
        <Link href="/stock/restock"
          className="flex-1 inline-flex items-center justify-center gap-1.5 surface border hairline rounded-2xl py-2.5 text-sm font-medium active:scale-[0.97] transition-transform">
          <PackagePlus className="h-4 w-4 text-[var(--accent)]" /> Restock
        </Link>
        <Link href="/stock/repack"
          className="flex-1 inline-flex items-center justify-center gap-1.5 surface border hairline rounded-2xl py-2.5 text-sm font-medium active:scale-[0.97] transition-transform">
          <Package className="h-4 w-4 text-[var(--fg-muted)]" /> Repack
        </Link>
      </div>

      {/* Search */}
      <div className="relative mb-4">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--fg-muted)] pointer-events-none" />
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Tafuta bidhaa… · Search products…"
          className="w-full surface border hairline rounded-2xl pl-10 pr-9 py-3 text-sm focus:outline-none focus:border-[var(--accent)] transition-colors"
        />
        {q && (
          <button type="button" onClick={() => setQ("")}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--fg-muted)]">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Loading skeleton */}
      {loading && !items && (
        <div className="space-y-2 animate-pulse">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-16 rounded-2xl bg-[var(--bg-elev)]" />
          ))}
        </div>
      )}

      {/* Product list */}
      {filtered.length > 0 && (
        <div className="space-y-1.5">
          {filtered.map((p) => {
            const low = p.lowStockThreshold != null && p.stockQty <= p.lowStockThreshold;
            return (
              <Link key={p.id} href={`/stock/${p.id}`}
                className="flex items-center justify-between gap-3 surface border hairline rounded-2xl px-4 py-3.5 active:scale-[0.99] transition-transform">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-sm truncate">{p.name}</p>
                    {p.isArchived && <Badge variant="muted" className="text-[10px]">Archived</Badge>}
                  </div>
                  <p className="text-xs text-[var(--fg-muted)] mt-0.5 truncate">{p.category} · {p.sku}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="num text-sm font-bold">{formatKES(p.priceCents)}</p>
                  <div className="flex items-center justify-end gap-1.5 mt-0.5">
                    <span className={`text-xs num font-medium ${low ? "text-[var(--accent)]" : "text-[var(--fg-muted)]"}`}>
                      {p.stockQty} unit{p.stockQty !== 1 ? "s" : ""}
                    </span>
                    {low && <Badge variant="warn" className="text-[10px] px-1.5 py-0">Chini</Badge>}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {items?.length === 0 && (
        <div className="text-center py-16 space-y-3">
          <p className="text-4xl">📦</p>
          <p className="font-semibold">Hakuna bidhaa bado</p>
          <p className="text-sm text-[var(--fg-muted)]">Anza kwa kuongeza bidhaa ya kwanza</p>
          <Link href="/stock/new"
            className="inline-flex items-center gap-2 accent-bg rounded-2xl px-5 py-3 text-sm font-semibold mt-2">
            Ongeza bidhaa →
          </Link>
        </div>
      )}

      {q && filtered.length === 0 && items && items.length > 0 && (
        <p className="text-center text-sm text-[var(--fg-muted)] py-8">
          Hakuna "{q}" · No products match
        </p>
      )}
    </div>
  );
}
