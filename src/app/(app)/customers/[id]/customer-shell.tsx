"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { RefreshCw, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatKES } from "@/lib/money";
import { fmtNairobi } from "@/lib/dates";
import { recordRepayment } from "../actions";
import { CustomerForm } from "../customer-form";
import type { Customer } from "@/lib/customers";

type Sale = { id: string; totalCents: number; createdAt: Date | string; paymentStatus: string };
type Payment = { id: string; amountCents: number; createdAt: Date | string; method: string; mpesaCode: string | null };

interface Data {
  customer: Customer;
  balance: number;
  creditSales: Sale[];
  paymentHistory: Payment[];
}

export function CustomerShell({ customerId }: { customerId: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Repayment form state
  const [method, setMethod] = useState<"cash" | "mpesa_pochi">("cash");
  const [amount, setAmount] = useState("");
  const [mpesaCode, setMpesaCode] = useState("");
  const [repaying, setRepaying] = useState(false);
  const [repayDone, setRepayDone] = useState(false);
  const [repayError, setRepayError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/customer/${customerId}`, { cache: "no-store" });
      if (!res.ok) throw new Error(await res.text());
      setData(await res.json());
    } catch (e) {
      setError((e as Error).message ?? "Failed to load");
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const onFocus = () => load();
    const onVisible = () => { if (!document.hidden) load(); };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  async function handleRepay(e: React.FormEvent) {
    e.preventDefault();
    if (!amount || Number(amount) <= 0) return;
    setRepaying(true);
    setRepayError(null);
    try {
      await recordRepayment({
        customerId,
        method,
        amountCents: Math.round(Number(amount) * 100),
        mpesaCode: mpesaCode || null,
      });
      setAmount("");
      setMpesaCode("");
      setRepayDone(true);
      await load(); // reload fresh data immediately
      setTimeout(() => setRepayDone(false), 3000);
    } catch (e) {
      setRepayError((e as Error).message ?? "Failed to record repayment");
    } finally {
      setRepaying(false);
    }
  }

  // ── Loading skeleton ──
  if (loading && !data) {
    return (
      <div className="pt-6 md:pt-12 space-y-6 animate-pulse">
        <div className="h-10 w-48 rounded-xl bg-[var(--bg-elev)]" />
        <div className="h-24 rounded-2xl bg-[var(--bg-elev)]" />
        <div className="space-y-3">
          {[1,2,3].map(i => <div key={i} className="h-12 rounded-xl bg-[var(--bg-elev)]" />)}
        </div>
      </div>
    );
  }

  // ── Error state ──
  if (error) {
    return (
      <div className="pt-6 md:pt-12 flex flex-col items-center gap-4 text-center py-20">
        <AlertCircle className="h-10 w-10 text-clay-500" />
        <p className="text-sm text-clay-500">{error}</p>
        <Button onClick={load}>Retry</Button>
      </div>
    );
  }

  if (!data) return null;
  const { customer, balance, creditSales, paymentHistory } = data;

  return (
    <div className="pt-6 md:pt-12 max-w-3xl space-y-14">

      {/* Header */}
      <header className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-[11px] uppercase tracking-[0.22em] text-muted">Customer</p>
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="flex items-center gap-1.5 text-xs text-muted hover:text-[var(--fg)] transition-colors disabled:opacity-40"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            {loading ? "Loading…" : "Refresh"}
          </button>
        </div>

        <div className="flex items-start justify-between gap-4 flex-wrap">
          <h1 className="display text-4xl md:text-5xl tracking-tightest">{customer.name}</h1>
          <div className="flex gap-2 flex-wrap">
            {customer.isCreditCustomer && <Badge variant="muted">Credit</Badge>}
            {customer.isMpesaCustomer && <Badge>M-PESA</Badge>}
          </div>
        </div>
        {customer.alias && <p className="text-muted">"{customer.alias}"</p>}
        {(customer.phones as string[])?.length > 0 && (
          <p className="text-sm text-muted">{(customer.phones as string[]).join(" · ")}</p>
        )}

        {/* Outstanding balance — prominent */}
        {balance > 0 && (
          <div className="rounded-2xl border border-clay-500/40 bg-clay-500/5 p-5 flex items-center justify-between gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.18em] text-clay-500 mb-1">Outstanding balance</p>
              <p className="display num text-3xl tracking-tightest text-clay-500">{formatKES(balance)}</p>
            </div>
            {/* Quick-scroll anchor to repayment form */}
            <a href="#repay" className="flex-shrink-0 px-4 py-2.5 rounded-xl bg-clay-500 text-white text-sm font-medium active:scale-95 transition-transform">
              Settle →
            </a>
          </div>
        )}
        {balance === 0 && customer.isCreditCustomer && (
          <div className="rounded-2xl border p-4" style={{ borderColor: "var(--green)", background: "rgba(45,106,79,0.08)" }}>
            <p className="text-sm font-medium" style={{ color: "var(--green)" }}>✓ Mkopo umelipwa · All credit cleared</p>
          </div>
        )}
      </header>

      {/* Credit sales */}
      {customer.isCreditCustomer && (
        <section className="space-y-4">
          <p className="text-[11px] uppercase tracking-[0.22em] text-muted">Unpaid credit sales</p>
          <div className="hairline-t">
            {creditSales.length === 0 ? (
              <p className="py-6 text-sm text-muted">No outstanding credit.</p>
            ) : (
              creditSales.map((s) => (
                <div key={s.id} className="flex items-center justify-between hairline-b py-4 gap-4">
                  <div>
                    <p className="text-sm font-medium num">{formatKES(s.totalCents)}</p>
                    <p className="text-xs text-muted mt-0.5">{fmtNairobi(new Date(s.createdAt))}</p>
                  </div>
                  <Badge variant={s.paymentStatus === "credit_unpaid" ? "warn" : "muted"}>
                    {s.paymentStatus === "credit_unpaid" ? "Unpaid" : "Partial"}
                  </Badge>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {/* ── Repayment form ── */}
      {customer.isCreditCustomer && balance > 0 && (
        <section id="repay" className="space-y-5 rounded-2xl border hairline p-6">
          <p className="text-[11px] uppercase tracking-[0.22em] text-muted">Record repayment</p>

          <form onSubmit={handleRepay} className="space-y-5">
            {/* Method */}
            <div className="flex gap-2">
              {(["cash", "mpesa_pochi"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethod(m)}
                  className={`flex-1 py-3 rounded-2xl text-sm font-medium border transition-colors ${method === m ? "accent-bg border-transparent" : "hairline hover:surface"}`}
                >
                  {m === "cash" ? "Cash" : "M-PESA"}
                </button>
              ))}
            </div>

            {/* Amount */}
            <div className="space-y-1.5">
              <label className="text-xs text-muted uppercase tracking-[0.18em]">Amount (KES)</label>
              <Input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={`Outstanding: ${formatKES(balance)}`}
                className="text-xl h-14"
                autoFocus={false}
                required
              />
              {/* Quick-fill full balance */}
              <button
                type="button"
                onClick={() => setAmount((balance / 100).toFixed(2))}
                className="text-xs text-muted underline"
              >
                Fill full balance ({formatKES(balance)})
              </button>
              {/* Show change/overpayment */}
              {amount && Number(amount) > 0 && (
                (() => {
                  const paid = Math.round(Number(amount) * 100);
                  const diff = paid - balance;
                  if (diff > 0) return (
                    <p className="text-sm font-medium text-[var(--green)]">
                      Change to return: {formatKES(diff)}
                    </p>
                  );
                  if (diff < 0) return (
                    <p className="text-sm text-muted">
                      Remaining after payment: {formatKES(Math.abs(diff))}
                    </p>
                  );
                  return <p className="text-sm text-[var(--green)]">✓ Exact amount</p>;
                })()
              )}
            </div>

            {/* M-PESA code */}
            {method === "mpesa_pochi" && (
              <div className="space-y-1.5">
                <label className="text-xs text-muted uppercase tracking-[0.18em]">M-PESA code (optional)</label>
                <Input
                  value={mpesaCode}
                  onChange={(e) => setMpesaCode(e.target.value.toUpperCase())}
                  placeholder="RCX1A2B3C4"
                />
              </div>
            )}

            {repayError && (
              <p className="text-sm text-clay-500 bg-clay-500/5 rounded-xl p-3">{repayError}</p>
            )}

            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={repaying || !amount || Number(amount) <= 0}
            >
              {repayDone ? "✓ Recorded — balance updated" : repaying ? "Saving…" : `Record ${amount ? formatKES(Math.round(Number(amount) * 100)) : ""} repayment →`}
            </Button>
          </form>
        </section>
      )}

      {/* Payment history */}
      <section className="space-y-4">
        <p className="text-[11px] uppercase tracking-[0.22em] text-muted">Payment history</p>
        <div className="hairline-t">
          {paymentHistory.length === 0 ? (
            <p className="py-6 text-sm text-muted">No payments yet.</p>
          ) : (
            paymentHistory.slice(0, 30).map((p) => (
              <div key={p.id} className="flex items-center justify-between hairline-b py-3.5 gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium capitalize">{p.method.replace("_", " ")}</p>
                  {p.mpesaCode && <p className="text-xs text-muted font-mono">{p.mpesaCode}</p>}
                </div>
                <p className="num text-sm font-semibold">{formatKES(p.amountCents)}</p>
                <p className="text-xs text-muted text-right">{fmtNairobi(new Date(p.createdAt))}</p>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Edit profile */}
      <section className="space-y-4">
        <p className="text-[11px] uppercase tracking-[0.22em] text-muted">Edit profile</p>
        <CustomerForm customer={customer} />
      </section>
    </div>
  );
}
