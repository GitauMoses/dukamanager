"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Search, Plus, X, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import type { Customer } from "@/lib/customers";

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/customers", { cache: "no-store" });
      setCustomers(await res.json());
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

  const filtered = !customers ? [] : q
    ? customers.filter(
        (c) =>
          c.name.toLowerCase().includes(q.toLowerCase()) ||
          (c.alias && c.alias.toLowerCase().includes(q.toLowerCase())) ||
          (c.phones as string[]).some((p) => p.includes(q))
      )
    : customers;

  return (
    <div className="pt-2">
      <PageHeader
        title="Wateja · Customers"
        action={
          <Link href="/customers/new"
            className="inline-flex items-center gap-2 accent-bg rounded-2xl px-4 py-2.5 text-sm font-semibold">
            <Plus className="h-4 w-4" /> Mpya
          </Link>
        }
      />

      {/* Search */}
      <div className="relative mb-4">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--fg-muted)] pointer-events-none" />
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Tafuta jina, simu… · Search name, phone…"
          className="w-full surface border hairline rounded-2xl pl-10 pr-9 py-3 text-sm focus:outline-none focus:border-[var(--accent)] transition-colors"
        />
        {q && (
          <button type="button" onClick={() => setQ("")}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--fg-muted)]">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Loading */}
      {loading && !customers && (
        <div className="space-y-2 animate-pulse">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-14 rounded-2xl bg-[var(--bg-elev)]" />
          ))}
        </div>
      )}

      {/* Refresh indicator */}
      {loading && customers && (
        <div className="flex items-center gap-1.5 text-xs text-[var(--fg-muted)] mb-2">
          <RefreshCw className="h-3 w-3 animate-spin" /> Inasasisha…
        </div>
      )}

      {/* List */}
      {filtered.length > 0 && (
        <div className="space-y-1.5">
          {filtered.map((c) => (
            <Link key={c.id} href={`/customers/${c.id}`}
              className="flex items-center justify-between gap-3 surface border hairline rounded-2xl px-4 py-3.5 active:scale-[0.99] transition-transform">
              <div className="min-w-0">
                <p className="font-semibold text-sm truncate">{c.name}</p>
                <p className="text-xs text-[var(--fg-muted)] truncate mt-0.5">
                  {c.alias ? `"${c.alias}" · ` : ""}{(c.phones as string[]).join(" · ")}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {c.isCreditCustomer && <Badge variant="warn">Mkopo</Badge>}
                {c.isMpesaCustomer && <Badge>M-PESA</Badge>}
              </div>
            </Link>
          ))}
        </div>
      )}

      {customers?.length === 0 && (
        <div className="text-center py-16 space-y-3">
          <p className="text-4xl">👥</p>
          <p className="font-semibold">Hakuna wateja bado</p>
          <p className="text-sm text-[var(--fg-muted)]">Ongeza wateja wa mkopo au M-PESA</p>
          <Link href="/customers/new"
            className="inline-flex items-center gap-2 accent-bg rounded-2xl px-5 py-3 text-sm font-semibold mt-2">
            Ongeza mteja wa kwanza →
          </Link>
        </div>
      )}

      {q && filtered.length === 0 && customers && customers.length > 0 && (
        <p className="text-center text-sm text-[var(--fg-muted)] py-8">
          Hakuna "{q}" · No customers match
        </p>
      )}
    </div>
  );
}
