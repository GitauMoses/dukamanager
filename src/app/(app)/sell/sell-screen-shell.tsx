"use client";

import { useEffect, useState } from "react";
import { SellScreen } from "./sell-screen";
import type { Product } from "@/lib/catalog";
import type { Customer } from "@/lib/customers";

export function SellScreenShell({ pochiNumber }: { pochiNumber: string }) {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [customers, setCustomers] = useState<Customer[] | null>(null);

  useEffect(() => {
    // Fire both requests in parallel; /api/catalog is cached by the service worker
    Promise.all([
      fetch("/api/catalog", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/customers", { cache: "no-store" }).then((r) => r.json()),
    ]).then(([prods, custs]) => {
      setProducts(prods);
      setCustomers(custs);
    }).catch(console.error);
  }, []);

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
    />
  );
}
