"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { updateProduct } from "../actions";
import type { Product } from "@/lib/catalog";

export function ProductEditForm({ product }: { product: Product }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    const fd = new FormData(e.currentTarget);
    fd.set("id", product.id);
    await updateProduct(fd);
    setPending(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-8">
      <input type="hidden" name="id" value={product.id} />
      <div className="space-y-1.5">
        <Label htmlFor="edit-name">Name</Label>
        <Input id="edit-name" name="name" defaultValue={product.name} required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="edit-category">Category</Label>
        <Input id="edit-category" name="category" defaultValue={product.category} required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="edit-price">Selling price (KES)</Label>
        <Input
          id="edit-price"
          name="price"
          type="number"
          step="1"
          min="0"
          defaultValue={Math.round(product.priceCents / 100)}
          required
          inputMode="numeric"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="edit-threshold">Low-stock alert at</Label>
        <Input
          id="edit-threshold"
          name="lowStockThreshold"
          type="number"
          min="0"
          defaultValue={product.lowStockThreshold ?? ""}
          inputMode="numeric"
          placeholder="–"
        />
      </div>
      <div className="col-span-full flex gap-8">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="expiryTracking"
            value="true"
            defaultChecked={product.expiryTracking}
            className="h-4 w-4 accent-lime-500"
          />
          Track expiry
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="isArchived"
            value="true"
            defaultChecked={product.isArchived}
            className="h-4 w-4 accent-clay-500"
          />
          Archive product
        </label>
      </div>
      <div className="col-span-full">
        <Button type="submit" disabled={pending}>
          {saved ? "Saved ✓" : pending ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
