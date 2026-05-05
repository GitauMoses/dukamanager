"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { Camera } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { BarcodeScanner } from "@/components/scanner/barcode-scanner";
import { createProduct } from "../actions";
import type { Product } from "@/lib/catalog";

export function NewProductForm({
  categories,
  repackParents,
}: {
  categories: string[];
  repackParents: Product[];
}) {
  const [unitType, setUnitType] = useState<"each" | "repack" | "loose_pack">("each");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [barcode, setBarcode] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const fd = new FormData(e.currentTarget);
    try {
      await createProduct(fd);
      router.refresh();
    } catch (err: unknown) {
      const e = err as { digest?: string; message?: string };
      if (e?.digest?.startsWith("NEXT_REDIRECT")) {
        // Tell the sell screen to reload its product list next time it's visible
        window.dispatchEvent(new CustomEvent("duka:catalog-updated"));
        router.refresh();
        router.push("/stock");
      } else {
        setError(e?.message ?? "Something went wrong");
      }
    } finally {
      setPending(false);
    }
  }

  const row = "space-y-1.5";

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-8">
      {/* Base fields */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className={row}>
          <Label htmlFor="name">Product name</Label>
          <Input id="name" name="name" required placeholder="Kabras Sugar 1kg" />
        </div>
        <div className={row}>
          <Label htmlFor="barcode">Barcode (optional)</Label>
          <div className="flex items-center gap-2">
            <Input
              id="barcode"
              name="barcode"
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              placeholder="6001234567890"
              className="flex-1"
            />
            <button
              type="button"
              onClick={() => setScannerOpen((v) => !v)}
              className={`h-10 w-10 flex-shrink-0 flex items-center justify-center rounded-full border hairline transition-colors ${scannerOpen ? "accent-bg" : "hover:surface"}`}
              aria-label="Scan barcode"
            >
              <Camera className="h-4 w-4" />
            </button>
          </div>
          {scannerOpen && (
            <div className="mt-2">
              <BarcodeScanner
                onDetected={(code) => {
                  setBarcode(code);
                  setScannerOpen(false);
                }}
                onClose={() => setScannerOpen(false)}
              />
            </div>
          )}
        </div>
        <div className={row}>
          <Label htmlFor="category">Category</Label>
          <Input
            id="category"
            name="category"
            required
            placeholder="Groceries"
            list="category-list"
          />
          <datalist id="category-list">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
        <div className={row}>
          <Label htmlFor="unitType">Unit type</Label>
          <Select
            id="unitType"
            name="unitType"
            value={unitType}
            onChange={(e) => setUnitType(e.target.value as typeof unitType)}
          >
            <option value="each">Each (packaged unit)</option>
            <option value="repack">Repack (broken from bulk)</option>
            <option value="loose_pack">Loose pack (pieces from a packet)</option>
          </Select>
        </div>
      </div>

      {/* Pricing */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
        <div className={row}>
          <Label htmlFor="cost">Cost (KES)</Label>
          <Input
            id="cost"
            name="cost"
            type="number"
            step="1"
            min="0"
            required
            inputMode="numeric"
            placeholder="25"
          />
        </div>
        <div className={row}>
          <Label htmlFor="price">Selling price (KES)</Label>
          <Input
            id="price"
            name="price"
            type="number"
            step="1"
            min="0"
            required
            inputMode="numeric"
            placeholder="40"
          />
        </div>
        <div className={row}>
          <Label htmlFor="stockQty">Initial stock</Label>
          <Input
            id="stockQty"
            name="stockQty"
            type="number"
            min="0"
            required
            inputMode="numeric"
            placeholder="0"
          />
        </div>
        <div className={row}>
          <Label htmlFor="lowStockThreshold">Low-stock alert at</Label>
          <Input
            id="lowStockThreshold"
            name="lowStockThreshold"
            type="number"
            min="0"
            inputMode="numeric"
            placeholder="–"
          />
        </div>
      </div>

      {/* Repack-specific */}
      {unitType === "repack" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 rounded-2xl border hairline p-6">
          <p className="col-span-full text-[11px] uppercase tracking-[0.18em] text-muted">
            Repack details
          </p>
          <div className={row}>
            <Label htmlFor="parentProductId">Parent bulk product (if child)</Label>
            <Select id="parentProductId" name="parentProductId">
              <option value="">– this is a bulk parent –</option>
              {repackParents.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </div>
          <div className={row}>
            <Label htmlFor="repackWeightGrams">Weight of this unit (grams)</Label>
            <Input
              id="repackWeightGrams"
              name="repackWeightGrams"
              type="number"
              min="1"
              inputMode="numeric"
              placeholder="e.g. 50000 for a 50kg sack, 1000 for 1kg bag"
            />
          </div>
        </div>
      )}

      {/* Loose-pack specific */}
      {unitType === "loose_pack" && (
        <div className="rounded-2xl border hairline p-6 space-y-6">
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted">
            Loose-pack details — enter the per-piece info
          </p>
          <div className={row}>
            <Label htmlFor="piecesPerPack">Pieces per packet</Label>
            <Input
              id="piecesPerPack"
              name="piecesPerPack"
              type="number"
              min="1"
              inputMode="numeric"
              placeholder="e.g. 12 for a mandazi packet of 12"
            />
          </div>
          <p className="text-xs text-muted">
            Set <strong>Cost</strong> to the per-piece cost (packet cost ÷ pieces). Set{" "}
            <strong>Initial stock</strong> to total pieces on hand.
          </p>
        </div>
      )}

      <div className={row}>
        <label className="flex items-center gap-3 text-sm">
          <input
            type="checkbox"
            name="expiryTracking"
            value="true"
            className="h-4 w-4 accent-lime-500"
          />
          Track expiry dates for this product
        </label>
      </div>

      {error && <p className="text-sm text-clay-500">{error}</p>}

      <div className="flex items-center gap-3 pt-2">
        <Button type="submit" disabled={pending} size="lg">
          {pending ? "Saving…" : "Add product →"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => window.history.back()}
          size="lg"
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
