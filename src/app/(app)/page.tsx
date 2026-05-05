import Link from "next/link";
import { AlertTriangle, ShoppingCart, PackagePlus, Users, Package } from "lucide-react";
import { formatKES } from "@/lib/money";
import { format } from "date-fns";
import { getTodayStats, getDailyRevenue, getTopProducts } from "@/lib/analytics";
import { RevenueChart } from "./revenue-chart";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const today = new Date();
  const [stats, sparkData, topProducts] = await Promise.all([
    getTodayStats(),
    getDailyRevenue(7),
    getTopProducts(5),
  ]);

  return (
    <div className="pt-2 space-y-6 max-w-2xl">

      {/* Date */}
      <p className="text-xs text-[var(--fg-muted)] font-medium uppercase tracking-wider">
        {format(today, "EEEE, d MMM yyyy")}
      </p>

      {/* Today's revenue hero */}
      <div className="accent-bg rounded-3xl p-6 shadow-md">
        <p className="text-sm opacity-80 mb-1">Leo · Today</p>
        <p className="num text-5xl font-bold tracking-tight">{formatKES(stats.revenueCents)}</p>
        <div className="mt-3 flex gap-4 text-sm opacity-90">
          <span>Faida: {formatKES(stats.expectedProfitCents)}</span>
          <span>·</span>
          <span>{stats.salesCount} uzo{stats.salesCount !== 1 ? "" : ""}</span>
        </div>
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-2">
        <Link href="/sell"
          className="surface border hairline rounded-2xl p-4 flex items-center gap-3 active:scale-[0.97] transition-transform">
          <span className="h-10 w-10 accent-bg rounded-xl flex items-center justify-center flex-shrink-0">
            <ShoppingCart className="h-5 w-5" />
          </span>
          <div>
            <p className="font-bold text-sm">Uza · Sell</p>
            <p className="text-xs text-[var(--fg-muted)]">Anza uzo mpya</p>
          </div>
        </Link>
        <Link href="/stock/restock"
          className="surface border hairline rounded-2xl p-4 flex items-center gap-3 active:scale-[0.97] transition-transform">
          <span className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0 bg-[var(--accent-soft)]">
            <PackagePlus className="h-5 w-5 text-[var(--accent)]" />
          </span>
          <div>
            <p className="font-bold text-sm">Restock</p>
            <p className="text-xs text-[var(--fg-muted)]">Ongeza stock</p>
          </div>
        </Link>
        <Link href="/customers"
          className="surface border hairline rounded-2xl p-4 flex items-center gap-3 active:scale-[0.97] transition-transform">
          <span className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0 bg-[var(--green-soft)]">
            <Users className="h-5 w-5 text-[var(--green)]" />
          </span>
          <div>
            <p className="font-bold text-sm">Wateja</p>
            <p className="text-xs text-[var(--fg-muted)]">Wateja wa mkopo</p>
          </div>
        </Link>
        <Link href="/stock"
          className="surface border hairline rounded-2xl p-4 flex items-center gap-3 active:scale-[0.97] transition-transform">
          <span className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "var(--warn-soft)" }}>
            <Package className="h-5 w-5" style={{ color: "var(--warn)" }} />
          </span>
          <div>
            <p className="font-bold text-sm">Bidhaa</p>
            <p className="text-xs text-[var(--fg-muted)]">Angalia stock</p>
          </div>
        </Link>
      </div>

      {/* Alerts */}
      {(stats.pendingMpesa > 0 || stats.lowStockCount > 0) && (
        <div className="space-y-2">
          {stats.pendingMpesa > 0 && (
            <Link href="/mpesa"
              className="flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-medium"
              style={{ borderColor: "var(--warn)", background: "var(--warn-soft)", color: "var(--warn)" }}>
              <AlertTriangle className="h-4 w-4 flex-shrink-0" />
              {stats.pendingMpesa} malipo ya M-PESA hayajathibitishwa
            </Link>
          )}
          {stats.lowStockCount > 0 && (
            <Link href="/stock"
              className="flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-medium accent-soft">
              <AlertTriangle className="h-4 w-4 flex-shrink-0" />
              Bidhaa {stats.lowStockCount} zina stock chini
            </Link>
          )}
        </div>
      )}

      {/* Stats strip */}
      <div className="grid grid-cols-2 gap-2">
        <StatCard label="Faida ya leo" value={formatKES(stats.realizedProfitCents)} />
        <StatCard label="Agent volume" value={formatKES(stats.agentVolumeCents)} />
      </div>

      {/* Revenue chart */}
      {sparkData.length > 0 && (
        <div className="surface border hairline rounded-2xl p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)] mb-3">
            Mauzo 7 siku · Revenue last 7 days
          </p>
          <RevenueChart data={sparkData} />
        </div>
      )}

      {/* Top products */}
      {topProducts.length > 0 && (
        <div className="surface border hairline rounded-2xl p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)] mb-3">
            Bidhaa bora · Top products
          </p>
          <div className="space-y-1">
            {topProducts.map((p, i) => (
              <div key={p.name} className="flex items-center justify-between py-2 hairline-b last:border-0">
                <div className="flex items-center gap-3">
                  <span className="h-6 w-6 rounded-full accent-bg text-xs flex items-center justify-center font-bold">{i + 1}</span>
                  <p className="text-sm font-medium truncate max-w-[160px]">{p.name}</p>
                </div>
                <div className="text-right">
                  <p className="num text-sm font-bold">{formatKES(p.revenue)}</p>
                  <p className="num text-xs text-[var(--fg-muted)]">{p.units} units</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="surface border hairline rounded-2xl px-4 py-3.5">
      <p className="text-xs text-[var(--fg-muted)] mb-1">{label}</p>
      <p className="num text-lg font-bold">{value}</p>
    </div>
  );
}
