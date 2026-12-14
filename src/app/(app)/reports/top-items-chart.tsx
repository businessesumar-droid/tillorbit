"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatPKR } from "@/lib/format-pkr";

export function TopItemsChart({ data }: { data: { name: string; revenue: number }[] }) {
  if (data.length === 0) {
    return <p className="py-8 text-center text-sm text-muted-foreground">No sales in this range.</p>;
  }

  // Shortest label that's still distinct, so the chart doesn't get
  // crowded with long "Product name (SKU)" strings on the axis.
  const chartData = data.slice(0, 8).map((d) => ({
    ...d,
    shortName: d.name.length > 18 ? `${d.name.slice(0, 18)}…` : d.name,
  }));

  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={chartData} layout="vertical" margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--color-border)" />
        <XAxis
          type="number"
          tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
          tick={{ fontSize: 11 }}
          stroke="var(--color-muted-foreground)"
        />
        <YAxis
          type="category"
          dataKey="shortName"
          width={120}
          tick={{ fontSize: 11 }}
          stroke="var(--color-muted-foreground)"
        />
        <Tooltip
          formatter={(value) => [formatPKR(Number(value)), "Revenue"]}
          contentStyle={{
            borderRadius: 8,
            border: "1px solid var(--color-border)",
            fontSize: 12,
          }}
        />
        <Bar dataKey="revenue" fill="var(--color-primary)" radius={[0, 4, 4, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
