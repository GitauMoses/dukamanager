"use client";

import { useEffect, useState, useCallback } from "react";
import { RefreshCw } from "lucide-react";
import { formatKES } from "@/lib/money";
import { fmtNairobi } from "@/lib/dates";
import { FamilyForm } from "./family-form";
import { PageHeader } from "@/components/page-header";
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
    <div className="pt-2 max-w-lg">
      <PageHeader
        title="Matumizi ya Nyumba"
        subtitle="Bidhaa za nyumbani — hazihusu mauzo · Family use — not counted as sales"
        action={
          loading && products.length > 0
            ? <RefreshCw className="h-4 w-4 animate-spin text-[var(--fg-muted)]" />
            : undefined
        }
      />

      {loading && products.length === 0 ? (
        <div className="space-y-2 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 rounded-2xl bg-[var(--bg-elev)]" />
          ))}
        </div>
      ) : (
        <FamilyForm products={products} onSaved={load} />
      )}

      {recent.length > 0 && (
        <section className="mt-8 space-y-3">
          <p className="text-xs uppercase tracking-wider text-[var(--fg-muted)] font-semibold">
            Matumizi ya hivi karibuni · Recent
          </p>
          <div className="space-y-1.5">
            {recent.map((fc) => (
              <div key={fc.id}
                className="flex items-center justify-between surface border hairline rounded-2xl px-4 py-3.5">
                <div>
                  <p className="text-sm font-semibold">{fc.consumedBy}</p>
                  {fc.note && <p className="text-xs text-[var(--fg-muted)]">{fc.note}</p>}
                  <p className="text-xs text-[var(--fg-muted)] mt-0.5">{fmtNairobi(new Date(fc.createdAt))}</p>
                </div>
                <div className="text-right">
                  <p className="num text-sm font-bold">{formatKES(fc.subtotalCents)}</p>
                  <p className="num text-xs text-[var(--fg-muted)]">bei: {formatKES(fc.costBasisCents)}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
