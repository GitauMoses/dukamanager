"use client";

import { useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import type { Customer } from "@/lib/customers";

export function CustomerSearch({ customers }: { customers: Customer[] }) {
  const [q, setQ] = useState("");
  const filtered = q
    ? customers.filter(
        (c) =>
          c.name.toLowerCase().includes(q.toLowerCase()) ||
          (c.alias && c.alias.toLowerCase().includes(q.toLowerCase())) ||
          (c.phones as string[]).some((p) => p.includes(q))
      )
    : customers;

  return (
    <div className="space-y-4">
      <input
        type="text"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search by name, alias, or phone…"
        className="w-full max-w-sm bg-transparent border-b hairline py-2.5 text-base focus:outline-none focus:border-[var(--fg)] placeholder:text-muted"
      />
      <div className="hairline-t">
        {filtered.map((c) => (
          <Link
            key={c.id}
            href={`/customers/${c.id}`}
            className="flex items-center justify-between gap-4 hairline-b py-4 px-1 hover:bg-[var(--bg-elev)] transition-colors"
          >
            <div className="min-w-0">
              <p className="font-medium truncate">{c.name}</p>
              <p className="text-xs text-muted">{c.alias ? `"${c.alias}" · ` : ""}{(c.phones as string[]).join(", ")}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {c.isCreditCustomer && <Badge variant="muted">Credit</Badge>}
              {c.isMpesaCustomer && <Badge>M-PESA</Badge>}
            </div>
          </Link>
        ))}
        {filtered.length === 0 && q && (
          <p className="py-8 text-sm text-muted">No customers match "{q}"</p>
        )}
      </div>
    </div>
  );
}
