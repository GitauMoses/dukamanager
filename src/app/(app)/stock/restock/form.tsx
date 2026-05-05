"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Camera } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { recordRestock } from "../actions";
import { formatKES } from "@/lib/money";
import type { Product } from "@/lib/catalog";
import { BarcodeScanner } from "@/components/scanner/barcode-scanner";

type Item = { productId: string; qty: number; unitCostCents: number; expiryDate: string };

export function RestockForm({ products }: { products: Product[] }) {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([
    { productId: "", qty: 1, unitCostCents: 0, expiryDate: "" },
  ]);
  const [supplier, setSupplier] = useState("");
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scanningRowIdx, setScanningRowIdx] = useState<number | null>(null);

  const total = items.reduce((s, i) => s + i.qty * i.unitCostCents, 0);

  function updateItem(idx: number, patch: Partial<Item>) {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  }

  function addRow() {
    setItems((prev) => [
      ...prev,
      { productId: "", qty: 1, unitCostCents: 0, expiryDate: "" },
    ]);
  }

  function removeRow(idx: number) {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  }

  function handleBarcodeScan(barcode: string, rowIdx: number) {
    const product = products.find((p) => p.barcode === barcode);
    if (product) {
      updateItem(rowIdx, { productId: product.id, unitCostCents: product.costCents });
      setScanningRowIdx(null);
    } else {
      setError(`No product found for barcode: ${barcode}`);
      setScanningRowIdx(null);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (items.some((i) => !i.productId)) {
      setError("Select a product for each row");
      return;
    }
    setPending(true);
    setError(null);
    try {
      await recordRestock({
        supplierName: supplier,
        note,
        items: items.map((i) => ({
          productId: i.productId,
          qty: i.qty,
          unitCostCents: Math.round(i.unitCostCents),
          expiryDate: i.expiryDate || undefined,
        })),
      });
      router.refresh();
      router.push("/stock");
    } catch (err: unknown) {
      setError((err as Error).message ?? "Failed to save");
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-10">
      {/* Supplier */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="space-y-1.5">
          <Label htmlFor="supplier">Supplier (optional)</Label>
          <Input
            id="supplier"
            value={supplier}
            onChange={(e) => setSupplier(e.target.value)}
            placeholder="e.g. Uchumi Wholesalers"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="note">Note</Label>
          <Input
            id="note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional note"
          />
        </div>
      </div>

      {/* Line items */}
      <div className="space-y-4">
        <div className="hidden md:grid grid-cols-12 gap-3 text-[11px] uppercase tracking-[0.18em] text-muted px-1">
          <div className="col-span-5">Product</div>
          <div className="col-span-2 text-right">Qty</div>
          <div className="col-span-3 text-right">Unit cost (KES)</div>
          <div className="col-span-2 text-right">Line total</div>
        </div>
        <div className="hairline-t space-y-0">
          {items.map((item, idx) => {
            const lineTotal = item.qty * item.unitCostCents;
            const prod = products.find((p) => p.id === item.productId);
            return (
              <div key={idx} className="grid grid-cols-12 gap-3 hairline-b items-center py-3">
                <div className="col-span-12 md:col-span-5 space-y-1">
                  <div className="flex items-center gap-2">
                    <select
                      value={item.productId}
                      onChange={(e) => {
                        const p = products.find((pr) => pr.id === e.target.value);
                        updateItem(idx, {
                          productId: e.target.value,
                          unitCostCents: p ? p.costCents : 0,
                        });
                      }}
                      className="flex-1 bg-transparent border-0 border-b hairline py-2 text-sm focus:outline-none"
                      required
                    >
                      <option value="">Select product…</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setScanningRowIdx(scanningRowIdx === idx ? null : idx)}
                      className={`h-8 w-8 flex items-center justify-center rounded-full border hairline flex-shrink-0 transition-colors ${scanningRowIdx === idx ? "accent-bg" : "hover:surface"}`}
                      aria-label="Scan barcode"
                    >
                      <Camera className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {scanningRowIdx === idx && (
                    <BarcodeScanner
                      onDetected={(code) => handleBarcodeScan(code, idx)}
                      onClose={() => setScanningRowIdx(null)}
                    />
                  )}
                  {prod?.expiryTracking && (
                    <input
                      type="date"
                      value={item.expiryDate}
                      onChange={(e) => updateItem(idx, { expiryDate: e.target.value })}
                      className="w-full bg-transparent border-0 border-b hairline py-1 text-xs focus:outline-none text-muted"
                    />
                  )}
                </div>
                <div className="col-span-4 md:col-span-2">
                  <input
                    type="number"
                    min="1"
                    value={item.qty}
                    onChange={(e) => updateItem(idx, { qty: Number(e.target.value) })}
                    className="w-full bg-transparent border-0 border-b hairline py-2 text-sm text-right focus:outline-none num"
                  />
                </div>
                <div className="col-span-5 md:col-span-3">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={(item.unitCostCents / 100).toFixed(2)}
                    onChange={(e) =>
                      updateItem(idx, { unitCostCents: Math.round(Number(e.target.value) * 100) })
                    }
                    className="w-full bg-transparent border-0 border-b hairline py-2 text-sm text-right focus:outline-none num"
                  />
                </div>
                <div className="col-span-2 md:col-span-2 text-right num text-sm text-muted">
                  {formatKES(lineTotal)}
                </div>
                <button
                  type="button"
                  onClick={() => removeRow(idx)}
                  className="absolute right-0 md:static col-span-1 text-muted hover:text-clay-500 p-1"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
        <button
          type="button"
          onClick={addRow}
          className="flex items-center gap-2 text-sm text-muted hover:text-[var(--fg)] transition-colors"
        >
          <Plus className="h-4 w-4" /> Add line
        </button>
      </div>

      {/* Total + submit */}
      <div className="flex items-center justify-between hairline-t pt-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted">Total cost</p>
          <p className="display num text-3xl tracking-tightest">{formatKES(total)}</p>
        </div>
        <div className="flex gap-3 items-center">
          {error && <p className="text-sm text-clay-500">{error}</p>}
          <Button type="submit" size="lg" disabled={pending || items.length === 0}>
            {pending ? "Saving…" : "Record restock →"}
          </Button>
        </div>
      </div>
    </form>
  );
}
