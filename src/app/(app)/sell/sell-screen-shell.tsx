"use client";

import { useEffect, useState, useCallback } from "react";
import { SellScreen } from "./sell-screen";
import type { Product } from "@/lib/catalog";
import type { Customer } from "@/lib/customers";

export function SellScreenShell({ pochiNumber }: { pochiNumber: string }) {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [customers, setCustomers] = useState<Customer[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    try {
      const [prods, custs] = await Promise.all([
        fetch("/api/catalog", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/customers", { cache: "no-store" }).then((r) => r.json()),
      ]);
      setProducts(prods);
      setCustomers(custs);
    } catch (e) {
      console.error(e);
    } finally {
      setRefreshing(false);
    }
  }, []);

  // Initial load
  useEffect(() => { load(); }, [load]);

  // Refetch whenever this screen becomes active again — covers all navigation patterns:
  // - switching browser tabs (visibilitychange)
  // - returning from another app (focus)
  // - back/forward cache restore (pageshow)
  // - custom event fired after adding products/customers
  useEffect(() => {
    const onVisible = () => { if (!document.hidden) load(); };
    const onFocus = () => load();
    const onPageShow = (e: PageTransitionEvent) => { if (e.persisted) load(); };
    const onCatalogUpdated = () => load();

    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onFocus);
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("duka:catalog-updated", onCatalogUpdated);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("duka:catalog-updated", onCatalogUpdated);
    };
  }, [load]);

  if (!products || !customers) {
    return (
      <div className="pt-2 space-y-4 animate-pulse">
        <div className="h-12 rounded-2xl bg-[var(--bg-elev)] w-full" />
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-[var(--bg-elev)]" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <SellScreen
      products={products}
      customers={customers}
      pochiNumber={pochiNumber}
      onRequestRefresh={() => load(true)}
      refreshing={refreshing}
    />
  );
}
