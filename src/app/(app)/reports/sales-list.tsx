"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatKES } from "@/lib/money";
import { fmtNairobi } from "@/lib/dates";
import { Badge } from "@/components/ui/badge";
import { deleteSale } from "../sell/actions";

type Sale = { id: string; totalCents: number; paymentStatus: string; createdAt: Date };

export function SalesList({ sales }: { sales: Sale[] }) {
  const router = useRouter();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      await deleteSale({ saleId: id });
      router.refresh();
    } finally {
      setDeletingId(null);
      setConfirmId(null);
    }
  }

  if (sales.length === 0) return <p className="py-6 text-sm text-muted">No sales yet.</p>;

  return (
    <div className="hairline-t">
      {sales.map((s) => (
        <div key={s.id} className="hairline-b py-3">
          <div className="grid grid-cols-12 gap-3 items-center">
            <div className="col-span-5 text-sm num">{formatKES(s.totalCents)}</div>
            <div className="col-span-4 text-right">
              <Badge variant={s.paymentStatus === "paid" ? "default" : s.paymentStatus === "partial" ? "muted" : "warn"}>
                {s.paymentStatus.replace("_", " ")}
              </Badge>
            </div>
            <div className="col-span-2 text-right text-xs text-muted">{fmtNairobi(s.createdAt, "d MMM, HH:mm")}</div>
            <div className="col-span-1 text-right">
              {confirmId === s.id ? (
                <button
                  type="button"
                  onClick={() => handleDelete(s.id)}
                  disabled={deletingId === s.id}
                  className="text-xs text-clay-500 hover:underline"
                >
                  {deletingId === s.id ? "…" : "sure?"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmId(s.id)}
                  className="text-xs text-muted hover:text-clay-500"
                  aria-label="Delete sale"
                >
                  ✕
                </button>
              )}
            </div>
          </div>
          {confirmId === s.id && deletingId !== s.id && (
            <div className="flex items-center gap-3 mt-1 pl-0">
              <span className="text-xs text-muted">Delete and reverse stock?</span>
              <button type="button" onClick={() => setConfirmId(null)} className="text-xs text-muted hover:underline">Cancel</button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
