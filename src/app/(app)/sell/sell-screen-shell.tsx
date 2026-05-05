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

  // Refetch every time the page becomes visible again (e.g. after adding a product)
  useEffect(() => {
    const onVisible = () => { if (!document.hidden) load(); };
    document.addEventListener("visibilitychange", onVisible);
    // Also refetch when a product/customer is added (custom event from actions)
    window.addEventListener("duka:catalog-updated", () => load());
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("duka:catalog-updated", () => load());
    };
  }, [load]);

  if (!products || !customers) {
    return (
      <div className="pt-6 space-y-4 animate-pulse">
        <div className="h-10 rounded-full bg-[var(--bg-elev)] w-full" />
        <div className="grid grid-cols-4 gap-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-16 rounded-xl bg-[var(--bg-elev)]" />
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
