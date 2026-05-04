"use client";

import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";

type Row = { date: string; revenue: number; profit: number };

export function RevenueChart({ data }: { data: Row[] }) {
  return (
    <div style={{ touchAction: "pan-y" }}>
    <ResponsiveContainer width="100%" height={180}>
      <AreaChart data={data} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#d4f227" stopOpacity={0.25} />
            <stop offset="95%" stopColor="#d4f227" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="profit" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#8ba80c" stopOpacity={0.2} />
            <stop offset="95%" stopColor="#8ba80c" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--hairline)" />
        <XAxis dataKey="date" tick={{ fontSize: 10, fill: "var(--fg-muted)" }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 10, fill: "var(--fg-muted)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}`} width={40} />
        <Tooltip
          contentStyle={{ background: "var(--bg-elev)", border: "1px solid var(--hairline)", borderRadius: 12, fontSize: 12 }}
          formatter={(v: unknown) => [`KES ${Number(v).toLocaleString()}`, undefined]}
        />
        <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#d4f227" strokeWidth={2} fill="url(#rev)" dot={false} />
        <Area type="monotone" dataKey="profit" name="Profit" stroke="#8ba80c" strokeWidth={1.5} fill="url(#profit)" dot={false} />
      </AreaChart>
    </ResponsiveContainer>
    </div>
  );
}
