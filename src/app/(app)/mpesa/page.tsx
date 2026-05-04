export const dynamic = "force-dynamic";

import { desc } from "drizzle-orm";
import { db } from "@/db/client";
import { mpesaAgentTransactions } from "@/db/schema";
import { listCustomers } from "@/lib/customers";
import { getAppSettings } from "@/lib/settings";
import { formatKES } from "@/lib/money";
import { fmtNairobi } from "@/lib/dates";
import { Badge } from "@/components/ui/badge";
import { AgentForm } from "./agent-form";

export default async function MpesaPage() {
  const [settings, recentTx, customers] = await Promise.all([
    getAppSettings(),
    db.select().from(mpesaAgentTransactions).orderBy(desc(mpesaAgentTransactions.createdAt)).limit(30),
    listCustomers(),
  ]);

  const todayDeposits = recentTx.filter((t) => t.type === "deposit").reduce((s, t) => s + t.amountCents, 0);
  const todayWithdrawals = recentTx.filter((t) => t.type === "withdrawal").reduce((s, t) => s + t.amountCents, 0);
  // Float: deposits come in (add to float), withdrawals go out (reduce float)
  const netFloat = todayDeposits - todayWithdrawals;

  return (
    <div className="pt-6 md:pt-12 space-y-12 max-w-3xl">
      <div>
        <p className="text-[11px] uppercase tracking-[0.22em] text-muted mb-2">Agent business</p>
        <h1 className="display text-5xl tracking-tightest">M-PESA.</h1>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 hairline-t">
        {[
          { label: "Deposits", value: formatKES(todayDeposits) },
          { label: "Withdrawals", value: formatKES(todayWithdrawals) },
          { label: "Net float", value: formatKES(netFloat) },
        ].map(({ label, value }) => (
          <div key={label} className="hairline-b py-5 md:px-4 md:[&:not(:last-child)]:hairline-r">
            <p className="text-[11px] uppercase tracking-[0.18em] text-muted mb-1">{label}</p>
            <p className="display num text-2xl tracking-tightest">{value}</p>
          </div>
        ))}
      </div>

      {settings.agentNumber && (
        <div className="rounded-2xl border hairline p-4 text-sm">
          <p className="text-muted text-xs uppercase tracking-[0.18em] mb-1">Agent number</p>
          <p className="font-mono text-xl">{settings.agentNumber}</p>
          {settings.agentStoreNumber && (
            <p className="text-xs text-muted mt-1">Store: {settings.agentStoreNumber}</p>
          )}
        </div>
      )}

      <AgentForm customers={customers} />

      {/* Recent transactions */}
      {recentTx.length > 0 && (
        <section className="space-y-4">
          <p className="text-[11px] uppercase tracking-[0.22em] text-muted">Today's transactions</p>
          <div className="hairline-t">
            {recentTx.map((t) => (
              <div key={t.id} className="grid grid-cols-12 gap-3 hairline-b py-4 items-center">
                <div className="col-span-6">
                  <p className="text-sm font-medium">{t.customerNameSnapshot}</p>
                  <p className="text-xs text-muted font-mono">{t.customerPhone}</p>
                  {t.mpesaCode && <p className="text-xs text-muted">{t.mpesaCode}</p>}
                </div>
                <div className="col-span-3 text-right">
                  <Badge variant={t.type === "deposit" ? "default" : "muted"}>
                    {t.type}
                  </Badge>
                </div>
                <div className="col-span-3 text-right">
                  <p className="num text-sm">{formatKES(t.amountCents)}</p>
                  <p className="text-xs text-muted">{fmtNairobi(t.createdAt)}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
