import Link from "next/link";
import { ArrowUpRight, AlertTriangle } from "lucide-react";
import { formatKES } from "@/lib/money";
import { format } from "date-fns";
import { getTodayStats, getDailyRevenue, getTopProducts } from "@/lib/analytics";

// Revalidate at most every 60 s — sales mutations call revalidateTag anyway
export const revalidate = 60;
import { RevenueChart } from "./revenue-chart";

export default async function DashboardPage() {
  const today = new Date();
  const [stats, sparkData, topProducts] = await Promise.all([
    getTodayStats(),
    getDailyRevenue(7),
    getTopProducts(5),
  ]);

  return (
    <div className="space-y-16 md:space-y-20">
      {/* Hero */}
      <section className="pt-6 md:pt-12">
        <div className="flex items-center gap-3 mb-8">
          <span className="text-[11px] uppercase tracking-[0.22em] text-muted">
            {format(today, "EEEE · d MMM yyyy")}
          </span>
          <span className="h-px flex-1 hairline-b" />
        </div>

        <p className="display italic text-3xl md:text-4xl text-muted mb-2">Today,</p>
        <div className="flex items-end gap-4">
          <span className="display num text-[clamp(3.5rem,11vw,8rem)] leading-[0.9] tracking-tightest">
            {formatKES(stats.revenueCents).replace("KES ", "")}
          </span>
          <span className="text-[11px] uppercase tracking-[0.22em] text-muted pb-3 md:pb-5">KES</span>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link href="/sell" className="group inline-flex items-center gap-2 rounded-full accent-bg px-6 py-3 text-sm font-medium transition-all hover:gap-3">
            New sale <ArrowUpRight className="h-4 w-4 transition-transform group-hover:rotate-45" />
          </Link>
          <Link href="/stock/restock" className="inline-flex items-center gap-2 rounded-full border hairline px-6 py-3 text-sm hover:surface transition-colors">Restock</Link>
          <Link href="/family" className="inline-flex items-center gap-2 rounded-full border hairline px-6 py-3 text-sm hover:surface transition-colors">Family use</Link>
          <Link href="/mpesa" className="inline-flex items-center gap-2 rounded-full border hairline px-6 py-3 text-sm hover:surface transition-colors">M-PESA</Link>
        </div>
      </section>

      {/* Strip metrics */}
      <section className="grid grid-cols-2 md:grid-cols-4 hairline-t">
        <Strip label="Expected profit" value={formatKES(stats.expectedProfitCents)} />
        <Strip label="Realized profit" value={formatKES(stats.realizedProfitCents)} />
        <Strip label="Sales" value={String(stats.salesCount)} />
        <Strip label="Agent volume" value={formatKES(stats.agentVolumeCents)} />
      </section>

      {/* Alerts */}
      {(stats.pendingMpesa > 0 || stats.lowStockCount > 0) && (
        <section className="flex flex-wrap gap-3">
          {stats.pendingMpesa > 0 && (
            <div className="flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/5 px-4 py-2 text-sm text-amber-700 dark:text-amber-400">
              <AlertTriangle className="h-4 w-4" />
              {stats.pendingMpesa} unconfirmed M-PESA payment{stats.pendingMpesa !== 1 ? "s" : ""}
            </div>
          )}
          {stats.lowStockCount > 0 && (
            <Link href="/stock" className="flex items-center gap-2 rounded-full border border-clay-500/30 bg-clay-500/5 px-4 py-2 text-sm text-clay-500 hover:bg-clay-500/10 transition-colors">
              <AlertTriangle className="h-4 w-4" />
              {stats.lowStockCount} low-stock item{stats.lowStockCount !== 1 ? "s" : ""}
            </Link>
          )}
        </section>
      )}

      {/* Charts */}
      <section className="grid md:grid-cols-2 gap-10">
        <div className="space-y-4">
          <p className="text-[11px] uppercase tracking-[0.22em] text-muted">Revenue — 7 days</p>
          <RevenueChart data={sparkData} />
        </div>
        <div className="space-y-4">
          <p className="text-[11px] uppercase tracking-[0.22em] text-muted">Top products</p>
          {topProducts.length === 0
            ? <p className="text-sm text-muted">No sales yet.</p>
            : (
              <div className="hairline-t">
                {topProducts.map((p) => (
                  <div key={p.name} className="flex items-center justify-between hairline-b py-3">
                    <p className="text-sm truncate max-w-[60%]">{p.name}</p>
                    <div className="text-right">
                      <p className="num text-sm">{formatKES(p.revenue)}</p>
                      <p className="text-xs text-muted num">{p.units} units</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
        </div>
      </section>
    </div>
  );
}

function Strip({ label, value }: { label: string; value: string }) {
  return (
    <div className="hairline-b py-6 md:py-8 md:px-6 md:[&:not(:last-child)]:hairline-r">
      <p className="text-[11px] uppercase tracking-[0.18em] text-muted mb-2">{label}</p>
      <p className="display num text-2xl md:text-3xl tracking-tightest">{value}</p>
    </div>
  );
}
