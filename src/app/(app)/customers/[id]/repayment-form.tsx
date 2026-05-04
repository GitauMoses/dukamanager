"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { recordRepayment } from "../actions";

export function RepaymentForm({ customerId }: { customerId: string }) {
  const router = useRouter();
  const [method, setMethod] = useState<"cash" | "mpesa_pochi">("cash");
  const [amount, setAmount] = useState("");
  const [mpesaCode, setMpesaCode] = useState("");
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  async function handle(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    await recordRepayment({
      customerId,
      method,
      amountCents: Math.round(Number(amount) * 100),
      mpesaCode: mpesaCode || null,
    });
    setDone(true);
    setTimeout(() => { setDone(false); setAmount(""); setMpesaCode(""); router.refresh(); }, 1500);
    setPending(false);
  }

  return (
    <form onSubmit={handle} className="flex flex-wrap items-end gap-5">
      <div className="space-y-1.5">
        <Label>Method</Label>
        <div className="flex gap-2">
          {(["cash", "mpesa_pochi"] as const).map((m) => (
            <button key={m} type="button" onClick={() => setMethod(m)}
              className={`rounded-full px-4 py-2 text-xs border transition-colors ${method === m ? "accent-bg border-transparent" : "hairline hover:surface"}`}
            >
              {m === "cash" ? "Cash" : "M-PESA"}
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="rep-amt">Amount (KES)</Label>
        <Input id="rep-amt" type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required inputMode="decimal" placeholder="0.00" className="w-36" />
      </div>
      {method === "mpesa_pochi" && (
        <div className="space-y-1.5">
          <Label htmlFor="rep-code">M-PESA code</Label>
          <Input id="rep-code" value={mpesaCode} onChange={(e) => setMpesaCode(e.target.value.toUpperCase())} placeholder="RCX…" className="w-36" />
        </div>
      )}
      <Button type="submit" disabled={pending || !amount}>
        {done ? "Recorded ✓" : pending ? "Saving…" : "Record →"}
      </Button>
    </form>
  );
}
