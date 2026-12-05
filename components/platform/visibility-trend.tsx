"use client";

import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { VENDOR_COLORS, VENDOR_LABELS } from "@/components/platform/vendor-labels";

export function VisibilityTrend({ points, vendors }: { points: Record<string, number | string>[]; vendors: string[] }) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 8, right: 16, bottom: 0, left: -12 }}>
          <CartesianGrid strokeDasharray="3 3" className="stroke-border" vertical={false} />
          <XAxis
            dataKey="day"
            tickFormatter={(d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
            tick={{ fontSize: 11 }}
            minTickGap={24}
          />
          <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
          <Tooltip
            labelFormatter={(d) => new Date(String(d)).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
            formatter={(v, name) => [`${v}`, VENDOR_LABELS[String(name)] ?? String(name)]}
          />
          <Legend formatter={(name: string) => VENDOR_LABELS[name] ?? name} />
          {vendors.map((v) => (
            <Line key={v} type="monotone" dataKey={v} stroke={VENDOR_COLORS[v]} strokeWidth={2} dot={false} connectNulls />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
