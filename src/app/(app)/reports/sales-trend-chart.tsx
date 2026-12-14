"use client";

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatPKR } from "@/lib/format-pkr";

export function SalesTrendChart({ data }: { data: { date: string; total: number }[] }) {
  if (data.length < 2) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        Pick a date range with more than one day to see a trend.
      </p>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={220}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
        <defs>
          <linearGradient id="salesTrendFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.35} />
            <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
        <XAxis
          dataKey="date"
          tickFormatter={(d: string) =>
            new Date(`${d}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" })
          }
          tick={{ fontSize: 11 }}
          stroke="var(--color-muted-foreground)"
        />
        <YAxis
          tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
          tick={{ fontSize: 11 }}
          stroke="var(--color-muted-foreground)"
          width={40}
        />
        <Tooltip
          formatter={(value) => [formatPKR(Number(value)), "Sales"]}
          labelFormatter={(d) =>
            new Date(`${d}T00:00:00`).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })
          }
          contentStyle={{
            borderRadius: 8,
            border: "1px solid var(--color-border)",
            fontSize: 12,
          }}
        />
        <Area
          type="monotone"
          dataKey="total"
          stroke="var(--color-primary)"
          strokeWidth={2}
          fill="url(#salesTrendFill)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
