import { getDailyRevenue, getTopProducts, getRecentSales, getCreditBalances } from "@/lib/analytics";
import { formatKES } from "@/lib/money";
import { RevenueChart } from "../revenue-chart";
import { SalesList } from "./sales-list";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const [sparkData30, topProducts, creditBalances, recentSales] = await Promise.all([
    getDailyRevenue(30),
    getTopProducts(10),
    getCreditBalances(),
    getRecentSales(20),
  ]);

  const totalRevenue30 = sparkData30.reduce((s, r) => s + r.revenue, 0);
  const totalProfit30 = sparkData30.reduce((s, r) => s + r.profit, 0);

  return (
    <div className="pt-6 md:pt-12 space-y-16 max-w-5xl">
      <div>
        <p className="text-[11px] uppercase tracking-[0.22em] text-muted mb-2">Analytics</p>
        <h1 className="display text-5xl tracking-tightest">Reports.</h1>
      </div>

      {/* 30-day overview */}
      <section className="space-y-6">
        <p className="text-[11px] uppercase tracking-[0.22em] text-muted">30-day overview</p>
        <div className="grid grid-cols-2 md:grid-cols-3 hairline-t">
          <div className="hairline-b py-6 md:px-4 md:hairline-r">
            <p className="text-[11px] uppercase tracking-[0.18em] text-muted mb-1">Revenue</p>
            <p className="display num text-3xl tracking-tightest">{formatKES(Math.round(totalRevenue30 * 100))}</p>
          </div>
          <div className="hairline-b py-6 md:px-4 md:hairline-r">
            <p className="text-[11px] uppercase tracking-[0.18em] text-muted mb-1">Profit</p>
            <p className="display num text-3xl tracking-tightest">{formatKES(Math.round(totalProfit30 * 100))}</p>
          </div>
          <div className="hairline-b py-6 md:px-4">
            <p className="text-[11px] uppercase tracking-[0.18em] text-muted mb-1">Margin</p>
            <p className="display num text-3xl tracking-tightest">
              {totalRevenue30 > 0 ? ((totalProfit30 / totalRevenue30) * 100).toFixed(1) : "0"}%
            </p>
          </div>
        </div>
        <RevenueChart data={sparkData30} />
      </section>

      {/* Top products */}
      <section className="space-y-4">
        <p className="text-[11px] uppercase tracking-[0.22em] text-muted">Top products (all time)</p>
        <div className="hairline-t">
          {topProducts.map((p, i) => (
            <div key={p.name} className="grid grid-cols-12 gap-3 hairline-b items-center py-4">
              <div className="col-span-1 text-muted num text-sm">{i + 1}</div>
              <div className="col-span-7 text-sm font-medium truncate">{p.name}</div>
              <div className="col-span-2 text-right num text-sm">{p.units} units</div>
              <div className="col-span-2 text-right num text-sm">{formatKES(p.revenue)}</div>
            </div>
          ))}
          {topProducts.length === 0 && <p className="py-6 text-sm text-muted">No sales data yet.</p>}
        </div>
      </section>

      {/* Credit balances */}
      {creditBalances.length > 0 && (
        <section className="space-y-4">
          <p className="text-[11px] uppercase tracking-[0.22em] text-muted">Outstanding credit</p>
          <div className="hairline-t">
            {creditBalances.map((c) => (
              <div key={c.name} className="flex items-center justify-between hairline-b py-4">
                <p className="text-sm font-medium">{c.name}</p>
                <p className="num text-sm text-clay-500">{formatKES(c.total)}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Recent sales */}
      <section className="space-y-4">
        <p className="text-[11px] uppercase tracking-[0.22em] text-muted">Recent sales</p>
        <SalesList sales={recentSales} />
      </section>
    </div>
  );
}
