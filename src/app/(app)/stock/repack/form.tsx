"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { recordRepack } from "../actions";
import { formatKES } from "@/lib/money";
import { totalGramsProduced, withinRepackTolerance } from "@/lib/stock";
import type { Product } from "@/lib/catalog";

type Output = { childProductId: string; qtyProduced: number };

export function RepackForm({ parents, children }: { parents: Product[]; children: Product[] }) {
  const router = useRouter();
  const [parentId, setParentId] = useState("");
  const [parentQty, setParentQty] = useState(1);
  const [outputs, setOutputs] = useState<Output[]>([{ childProductId: "", qtyProduced: 0 }]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parent = parents.find((p) => p.id === parentId);
  const availableChildren = children.filter((c) => c.parentProductId === parentId);

  const totalGrams = totalGramsProduced(
    outputs.map((o) => {
      const c = availableChildren.find((ch) => ch.id === o.childProductId);
      return { qty: o.qtyProduced, gramsPerUnit: c?.repackWeightGrams ?? 0 };
    })
  );
  const expectedGrams = (parent?.repackWeightGrams ?? 0) * parentQty;
  const withinTol = expectedGrams > 0 && withinRepackTolerance(totalGrams, expectedGrams);
  const gramsDiff = totalGrams - expectedGrams;

  function updateOutput(idx: number, patch: Partial<Output>) {
    setOutputs((prev) => prev.map((o, i) => (i === idx ? { ...o, ...patch } : o)));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!parentId) return;
    setPending(true);
    setError(null);
    try {
      await recordRepack({ parentProductId: parentId, parentQtyConsumed: parentQty, outputs });
      router.push("/stock");
      router.refresh();
    } catch (err: unknown) {
      setError((err as Error).message ?? "Failed");
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-10">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="md:col-span-2 space-y-1.5">
          <Label htmlFor="parent">Bulk parent product</Label>
          <select
            id="parent"
            value={parentId}
            onChange={(e) => { setParentId(e.target.value); setOutputs([{ childProductId: "", qtyProduced: 0 }]); }}
            className="w-full bg-transparent border-0 border-b hairline py-3 text-base focus:outline-none"
            required
          >
            <option value="">Select parent…</option>
            {parents.map((p) => (
              <option key={p.id} value={p.id}>{p.name} (stock: {p.stockQty})</option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="parentQty">Units consumed</Label>
          <input
            id="parentQty"
            type="number"
            min="1"
            value={parentQty}
            onChange={(e) => setParentQty(Number(e.target.value))}
            className="w-full bg-transparent border-0 border-b hairline py-3 text-base text-right focus:outline-none num"
          />
        </div>
      </div>

      {parent && (
        <div className="text-sm text-muted space-y-1">
          <p>Parent cost locked at: <strong className="num text-[var(--fg)]">{formatKES(parent.costCents * parentQty)}</strong></p>
          <p>Total grams expected: <strong className="num">{expectedGrams.toLocaleString()}g</strong></p>
        </div>
      )}

      {/* Outputs */}
      {parentId && (
        <div className="space-y-4">
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted">Child outputs</p>
          <div className="hairline-t">
            {outputs.map((out, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-3 hairline-b items-center py-3">
                <div className="col-span-8">
                  <select
                    value={out.childProductId}
                    onChange={(e) => updateOutput(idx, { childProductId: e.target.value })}
                    className="w-full bg-transparent border-0 border-b hairline py-2 text-sm focus:outline-none"
                    required
                  >
                    <option value="">Select child product…</option>
                    {availableChildren.map((c) => (
                      <option key={c.id} value={c.id}>{c.name} ({c.repackWeightGrams}g)</option>
                    ))}
                  </select>
                </div>
                <div className="col-span-3">
                  <input
                    type="number"
                    min="0"
                    value={out.qtyProduced}
                    onChange={(e) => updateOutput(idx, { qtyProduced: Number(e.target.value) })}
                    placeholder="Qty"
                    className="w-full bg-transparent border-0 border-b hairline py-2 text-sm text-right focus:outline-none num"
                  />
                </div>
                <button type="button" onClick={() => setOutputs((p) => p.filter((_, i) => i !== idx))} className="col-span-1 text-muted hover:text-clay-500">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setOutputs((p) => [...p, { childProductId: "", qtyProduced: 0 }])}
            className="flex items-center gap-2 text-sm text-muted hover:text-[var(--fg)]"
          >
            <Plus className="h-4 w-4" /> Add size
          </button>

          {/* Weight reconciliation */}
          <div className={`rounded-2xl border p-4 text-sm ${withinTol ? "border-lime-500/30 text-lime-700 dark:text-lime-400" : expectedGrams > 0 ? "border-clay-500/30 text-clay-500" : "hairline text-muted"}`}>
            {expectedGrams > 0 ? (
              <>
                Produced <strong className="num">{totalGrams.toLocaleString()}g</strong> vs expected{" "}
                <strong className="num">{expectedGrams.toLocaleString()}g</strong> →{" "}
                {gramsDiff === 0 ? "exact match ✓" : withinTol ? `within 2% tolerance (${gramsDiff > 0 ? "+" : ""}${gramsDiff}g) ✓` : `${Math.abs(gramsDiff)}g difference — please review`}
              </>
            ) : (
              "Select a parent to see weight reconciliation"
            )}
          </div>
        </div>
      )}

      {error && <p className="text-sm text-clay-500">{error}</p>}

      <Button type="submit" size="lg" disabled={pending || !parentId}>
        {pending ? "Processing…" : "Record repack →"}
      </Button>
    </form>
  );
}
