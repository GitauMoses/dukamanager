"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { adjustStock } from "../actions";

export function AdjustStockForm({ productId }: { productId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function handle(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    const fd = new FormData(e.currentTarget);
    fd.set("productId", productId);
    await adjustStock(fd);
    (e.target as HTMLFormElement).reset();
    setPending(false);
    router.refresh();
  }

  return (
    <form onSubmit={handle} className="flex items-end gap-6">
      <div className="space-y-1.5">
        <Label htmlFor="adj-delta">Delta (+ or −)</Label>
        <Input
          id="adj-delta"
          name="delta"
          type="number"
          required
          inputMode="numeric"
          placeholder="e.g. −3 or +10"
          className="w-32"
        />
      </div>
      <div className="flex-1 space-y-1.5">
        <Label htmlFor="adj-note">Reason</Label>
        <Input id="adj-note" name="note" placeholder="e.g. Counted short" />
      </div>
      <Button type="submit" variant="outline" disabled={pending}>
        {pending ? "Saving…" : "Apply"}
      </Button>
    </form>
  );
}
