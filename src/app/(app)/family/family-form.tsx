"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { formatKES } from "@/lib/money";
import { recordFamilyConsumption } from "./actions";
import { MEMBERS } from "./constants";
import type { Product } from "@/lib/catalog";

type Item = { productId: string; qty: number; unitPriceCents: number; unitCostCents: number };

export function FamilyForm({ products, onSaved }: { products: Product[]; onSaved?: () => void }) {
  const router = useRouter();
  const [consumedBy, setConsumedBy] = useState(MEMBERS[0]);
  const [customMember, setCustomMember] = useState("");
  const [items, setItems] = useState<Item[]>([{ productId: "", qty: 1, unitPriceCents: 0, unitCostCents: 0 }]);
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);

  const member = consumedBy === "other" ? customMember : consumedBy;
  const subtotal = items.reduce((s, i) => s + i.qty * i.unitPriceCents, 0);

  function updateItem(idx: number, patch: Partial<Item>) {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  }

  async function handle(e: React.FormEvent) {
    e.preventDefault();
    if (items.some((i) => !i.productId)) return;
    setPending(true);
    await recordFamilyConsumption({ consumedBy: member, items, note });
    setItems([{ productId: "", qty: 1, unitPriceCents: 0, unitCostCents: 0 }]);
    setNote("");
    setPending(false);
    onSaved ? onSaved() : router.refresh();
  }

  return (
    <form onSubmit={handle} className="space-y-8">
      {/* Who consumed */}
      <div className="space-y-2">
        <Label>Who consumed</Label>
        <div className="flex flex-wrap gap-2">
          {[...MEMBERS, "other"].map((m) => (
            <button key={m} type="button" onClick={() => setConsumedBy(m)}
              className={`rounded-full px-4 py-2 text-sm border transition-colors ${consumedBy === m ? "accent-bg border-transparent" : "hairline hover:surface"}`}
            >
              {m}
            </button>
          ))}
        </div>
        {consumedBy === "other" && (
          <input value={customMember} onChange={(e) => setCustomMember(e.target.value)}
            placeholder="Name" className="mt-2 w-full max-w-xs bg-transparent border-b hairline py-2 focus:outline-none" />
        )}
      </div>

      {/* Items */}
      <div className="space-y-3 hairline-t">
        {items.map((item, idx) => (
          <div key={idx} className="grid grid-cols-12 gap-3 hairline-b items-center py-3">
            <div className="col-span-7">
              <select value={item.productId}
                onChange={(e) => {
                  const p = products.find((pr) => pr.id === e.target.value);
                  updateItem(idx, { productId: e.target.value, unitPriceCents: p?.priceCents ?? 0, unitCostCents: p?.costCents ?? 0 });
                }}
                className="w-full bg-transparent border-0 border-b hairline py-2 text-sm focus:outline-none" required>
                <option value="">Select product…</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div className="col-span-3">
              <input type="number" min="1" value={item.qty}
                onChange={(e) => updateItem(idx, { qty: Number(e.target.value) })}
                className="w-full bg-transparent border-0 border-b hairline py-2 text-sm text-right focus:outline-none num" />
            </div>
            <div className="col-span-1 text-right text-xs text-muted num">{formatKES(item.qty * item.unitPriceCents)}</div>
            <button type="button" onClick={() => setItems((p) => p.filter((_, i) => i !== idx))} className="col-span-1 text-muted hover:text-clay-500">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
        <button type="button" onClick={() => setItems((p) => [...p, { productId: "", qty: 1, unitPriceCents: 0, unitCostCents: 0 }])}
          className="flex items-center gap-2 text-sm text-muted hover:text-[var(--fg)]">
          <Plus className="h-4 w-4" /> Add item
        </button>
      </div>

      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional note…"
        className="w-full bg-transparent border-b hairline py-2 text-sm focus:outline-none placeholder:text-muted" />

      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-muted">Value consumed</p>
          <p className="display num text-2xl tracking-tightest">{formatKES(subtotal)}</p>
        </div>
        <Button type="submit" disabled={pending || !member}>
          {pending ? "Saving…" : "Record →"}
        </Button>
      </div>
    </form>
  );
}
