"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { createCustomer, updateCustomer } from "./actions";
import type { Customer } from "@/lib/customers";

export function CustomerForm({ customer }: { customer?: Customer }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function handle(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    const fd = new FormData(e.currentTarget);
    if (customer) {
      fd.set("id", customer.id);
      await updateCustomer(fd);
      router.refresh();
    } else {
      try {
        await createCustomer(fd);
      } catch (err: unknown) {
        const e = err as { digest?: string };
        if (e?.digest?.startsWith("NEXT_REDIRECT")) router.back();
      }
    }
    setPending(false);
  }

  const row = "space-y-1.5";

  return (
    <form onSubmit={handle} className="space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className={row}>
          <Label htmlFor="c-name">Full name *</Label>
          <Input id="c-name" name="name" required defaultValue={customer?.name} placeholder="John Kamau" />
        </div>
        <div className={row}>
          <Label htmlFor="c-alias">Alias / nickname</Label>
          <Input id="c-alias" name="alias" defaultValue={customer?.alias ?? ""} placeholder="JK" />
        </div>
        <div className={row}>
          <Label htmlFor="c-id">National ID</Label>
          <Input id="c-id" name="nationalId" defaultValue={customer?.nationalId ?? ""} placeholder="12345678" />
        </div>
        <div className={row}>
          <Label htmlFor="c-phones">Phone numbers (comma-separated)</Label>
          <Input
            id="c-phones"
            name="phones"
            defaultValue={(customer?.phones as string[] | undefined)?.join(", ") ?? ""}
            placeholder="0712345678, 0722345678"
          />
        </div>
      </div>

      <div className="flex gap-8">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="isCreditCustomer" value="true" defaultChecked={customer?.isCreditCustomer} className="h-4 w-4 accent-lime-500" />
          Credit customer
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="isMpesaCustomer" value="true" defaultChecked={customer?.isMpesaCustomer} className="h-4 w-4 accent-lime-500" />
          M-PESA agent customer
        </label>
      </div>

      <div className={row}>
        <Label htmlFor="c-note">Note</Label>
        <Input id="c-note" name="note" defaultValue={customer?.note ?? ""} placeholder="Any notes…" />
      </div>

      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Saving…" : customer ? "Save changes" : "Create customer →"}
      </Button>
    </form>
  );
}
