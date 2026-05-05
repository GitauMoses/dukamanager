"use client";

import { useEffect, useState, useCallback } from "react";
import { RefreshCw } from "lucide-react";
import { formatKES } from "@/lib/money";
import { fmtNairobi } from "@/lib/dates";
import { FamilyForm } from "./family-form";
import type { Product } from "@/lib/catalog";

type FamilyConsumption = {
  id: string;
  consumedBy: string;
  note: string | null;
  subtotalCents: number;
  costBasisCents: number;
  createdAt: string;
};

export default function FamilyPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [recent, setRecent] = useState<FamilyConsumption[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/family", { cache: "no-store" });
      const data = await res.json();
      setProducts(data.products);
      setRecent(data.recent);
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
    <div className="pt-6 md:pt-12 space-y-12 max-w-3xl">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-muted mb-2">Household</p>
          <h1 className="display text-5xl tracking-tightest">Family use.</h1>
          <p className="text-sm text-muted mt-2">Records stock deduction and cost. No revenue tracked.</p>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="flex items-center gap-1.5 text-xs text-muted hover:text-[var(--fg)] transition-colors pt-2 disabled:opacity-40"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {loading && products.length === 0 ? (
        <div className="space-y-3 animate-pulse">
          {[1,2,3].map(i => <div key={i} className="h-12 rounded-xl bg-[var(--bg-elev)]" />)}
        </div>
      ) : (
        <FamilyForm products={products} onSaved={load} />
      )}

      {recent.length > 0 && (
        <section className="space-y-4">
          <p className="text-[11px] uppercase tracking-[0.22em] text-muted">Recent</p>
          <div className="hairline-t">
            {recent.map((fc) => (
              <div key={fc.id} className="flex items-center justify-between hairline-b py-4">
                <div>
                  <p className="text-sm font-medium">{fc.consumedBy}</p>
                  {fc.note && <p className="text-xs text-muted">{fc.note}</p>}
                  <p className="text-xs text-muted">{fmtNairobi(new Date(fc.createdAt))}</p>
                </div>
                <div className="text-right">
                  <p className="num text-sm">{formatKES(fc.subtotalCents)}</p>
                  <p className="num text-xs text-muted">cost: {formatKES(fc.costBasisCents)}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
