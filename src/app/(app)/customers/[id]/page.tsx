export const dynamic = "force-dynamic";

import { notFound } from "next/navigation";
import Link from "next/link";
import { getCustomer, customerCreditBalanceCents, customerCreditSales, customerPayments } from "@/lib/customers";
import { formatKES } from "@/lib/money";
import { fmtNairobi } from "@/lib/dates";
import { Badge } from "@/components/ui/badge";
import { CustomerForm } from "../customer-form";
import { RepaymentForm } from "./repayment-form";

export default async function CustomerPage({ params }: { params: { id: string } }) {
  const [customer, balance, creditSales, paymentHistory] = await Promise.all([
    getCustomer(params.id),
    customerCreditBalanceCents(params.id),
    customerCreditSales(params.id),
    customerPayments(params.id),
  ]);
  if (!customer) notFound();

  return (
    <div className="pt-6 md:pt-12 max-w-3xl space-y-14">
      <header className="space-y-3">
        <p className="text-[11px] uppercase tracking-[0.22em] text-muted">Customer</p>
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <h1 className="display text-4xl md:text-5xl tracking-tightest">{customer.name}</h1>
          <div className="flex gap-2">
            {customer.isCreditCustomer && <Badge variant="muted">Credit</Badge>}
            {customer.isMpesaCustomer && <Badge>M-PESA</Badge>}
          </div>
        </div>
        {customer.alias && <p className="text-muted">"{customer.alias}"</p>}
        <p className="text-sm text-muted">{(customer.phones as string[]).join(" · ")}</p>

        {balance > 0 && (
          <div className="rounded-2xl border border-clay-500/30 bg-clay-500/5 p-5">
            <p className="text-[11px] uppercase tracking-[0.18em] text-clay-500 mb-1">Outstanding balance</p>
            <p className="display num text-3xl tracking-tightest text-clay-500">{formatKES(balance)}</p>
          </div>
        )}
      </header>

      {/* Credit section */}
      {customer.isCreditCustomer && (
        <section className="space-y-6">
          <p className="text-[11px] uppercase tracking-[0.22em] text-muted">Credit sales</p>
          <div className="hairline-t">
            {creditSales.length === 0 && <p className="py-6 text-sm text-muted">No outstanding credit.</p>}
            {creditSales.map((s) => (
              <div key={s.id} className="flex items-center justify-between hairline-b py-4">
                <div>
                  <p className="text-sm font-medium">{formatKES(s.totalCents)}</p>
                  <p className="text-xs text-muted">{fmtNairobi(s.createdAt)}</p>
                </div>
                <Badge variant={s.paymentStatus === "credit_unpaid" ? "warn" : "muted"}>
                  {s.paymentStatus === "credit_unpaid" ? "Unpaid" : "Partial"}
                </Badge>
              </div>
            ))}
          </div>

          {balance > 0 && (
            <div className="space-y-4">
              <p className="text-[11px] uppercase tracking-[0.22em] text-muted">Record repayment</p>
              <RepaymentForm customerId={customer.id} />
            </div>
          )}
        </section>
      )}

      {/* Payment history */}
      <section className="space-y-4">
        <p className="text-[11px] uppercase tracking-[0.22em] text-muted">Payment history</p>
        <div className="hairline-t">
          {paymentHistory.length === 0 && <p className="py-6 text-sm text-muted">No payments yet.</p>}
          {paymentHistory.slice(0, 20).map((p) => (
            <div key={p.id} className="grid grid-cols-12 gap-3 hairline-b py-3 items-center">
              <div className="col-span-5">
                <p className="text-sm font-medium capitalize">{p.method.replace("_", " ")}</p>
                {p.mpesaCode && <p className="text-xs text-muted font-mono">{p.mpesaCode}</p>}
              </div>
              <div className="col-span-4 text-right num text-sm">{formatKES(p.amountCents)}</div>
              <div className="col-span-3 text-right text-xs text-muted">{fmtNairobi(p.createdAt)}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Edit */}
      <section className="space-y-4">
        <p className="text-[11px] uppercase tracking-[0.22em] text-muted">Edit profile</p>
        <CustomerForm customer={customer} />
      </section>
    </div>
  );
}
