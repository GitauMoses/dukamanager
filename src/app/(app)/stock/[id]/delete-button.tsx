"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { deleteProduct } from "../actions";

export function DeleteProductButton({ id }: { id: string }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function handleDelete() {
    setPending(true);
    setError(null);
    const fd = new FormData();
    fd.set("id", id);
    try {
      await deleteProduct(fd);
      router.refresh();
      router.push("/stock");
    } catch (err: unknown) {
      const e = err as { digest?: string; message?: string };
      if (e?.digest?.startsWith("NEXT_REDIRECT")) { router.refresh(); router.push("/stock"); return; }
      setError(e?.message ?? "Failed to delete");
      setConfirming(false);
    } finally {
      setPending(false);
    }
  }

  if (!confirming) {
    return (
      <Button type="button" variant="ghost" onClick={() => setConfirming(true)} className="text-clay-500 hover:text-clay-600">
        Delete product
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-3 flex-wrap">
      <span className="text-sm text-clay-500">Are you sure? This cannot be undone.</span>
      <Button type="button" onClick={handleDelete} disabled={pending} className="bg-clay-500 text-white hover:bg-clay-600">
        {pending ? "Deleting…" : "Yes, delete"}
      </Button>
      <Button type="button" variant="ghost" onClick={() => setConfirming(false)}>Cancel</Button>
      {error && <p className="w-full text-xs text-clay-500">{error}</p>}
    </div>
  );
}
