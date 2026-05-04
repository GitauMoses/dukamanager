"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { formatKES } from "@/lib/money";
import { recordAgentTransaction } from "./actions";
import type { Customer } from "@/lib/customers";

export function AgentForm({ customers }: { customers: Customer[] }) {
  const router = useRouter();
  const [type, setType] = useState<"deposit" | "withdrawal">("deposit");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [mpesaCode, setMpesaCode] = useState("");
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  // Auto-fill from customer registry
  const matched = phone.length >= 4
    ? customers.find((c) => (c.phones as string[]).some((p) => p.includes(phone)))
    : null;

  async function handle(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    await recordAgentTransaction({
      type,
      customerPhone: phone,
      customerName: name,
      customerId: matched?.id ?? null,
      amountCents: Math.round(Number(amount) * 100),
      mpesaCode: mpesaCode || null,
    });
    setDone(true);
    setPhone(""); setName(""); setAmount(""); setMpesaCode("");
    setTimeout(() => { setDone(false); router.refresh(); }, 1500);
    setPending(false);
  }

  return (
    <form onSubmit={handle} className="space-y-8">
      <div className="flex gap-3">
        {(["deposit", "withdrawal"] as const).map((t) => (
          <button key={t} type="button" onClick={() => setType(t)}
            className={`rounded-full px-6 py-2.5 text-sm font-medium border transition-colors ${type === t ? "accent-bg border-transparent" : "hairline hover:surface"}`}
          >
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      <div className="text-xs text-muted">
        {type === "deposit"
          ? "Customer gives you cash → you send M-PESA → till cash ↑, float ↓"
          : "Customer sends M-PESA → you give cash → till cash ↓, float ↑"}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="space-y-1.5">
          <Label htmlFor="ag-phone">Customer phone *</Label>
          <Input id="ag-phone" value={phone} onChange={(e) => {
            setPhone(e.target.value);
            if (matched && !name) setName(matched.name);
          }} required inputMode="tel" placeholder="07XX XXX XXX" />
          {matched && <p className="text-xs text-lime-700 dark:text-lime-400">Matched: {matched.name}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ag-name">Customer name *</Label>
          <Input id="ag-name" value={name} onChange={(e) => setName(e.target.value)} required placeholder="As on national ID" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ag-amt">Amount (KES) *</Label>
          <Input id="ag-amt" type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required inputMode="decimal" placeholder="0.00" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ag-code">M-PESA code (optional)</Label>
          <Input id="ag-code" value={mpesaCode} onChange={(e) => setMpesaCode(e.target.value.toUpperCase())} placeholder="RCX…" />
        </div>
      </div>

      {amount && (
        <p className="text-sm text-muted">
          {type === "deposit" ? "Sending" : "Receiving"}: <strong className="num">{formatKES(Math.round(Number(amount) * 100))}</strong>
        </p>
      )}

      <Button type="submit" size="lg" disabled={pending || !phone || !name || !amount}>
        {done ? "Recorded ✓" : pending ? "Saving…" : `Record ${type} →`}
      </Button>
    </form>
  );
}
