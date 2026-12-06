"use client";

import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DashboardVisual } from "@/lib/dashboard-visuals";

const colours = ["#057F99", "#7B36EE", "#138C68", "#FF229E", "#0B5BAD", "#64748B"];
export function DashboardVisuals({ charts }: { charts: DashboardVisual[] }) {
  return <div className="grid gap-4 xl:grid-cols-2" data-dashboard-visuals>{charts.map(chart => {
    const unit = chart.unit ?? "count";
    const format = (value: number | null) => value === null ? "Not recorded" : new Intl.NumberFormat("en-GB", unit === "gbp" ? { style: "currency", currency: "GBP", maximumFractionDigits: 2 } : { maximumFractionDigits: 2 }).format(value) + (unit === "hours" ? " h" : "");
    for (const row of chart.rows) for (const value of [row.value, row.comparison]) {
      if (value !== undefined && value !== null && (!Number.isFinite(value) || chart.kind === "donut" && value < 0)) throw new Error(`Invalid recorded chart value for ${chart.title}.`);
    }
    const hasValues = chart.rows.some(row => row.value !== null && row.value !== 0 || row.comparison != null && row.comparison !== 0);
    const unknown = chart.rows.filter(row => row.value === null || chart.comparisonLabel && row.comparison == null).length;
    return <section key={chart.title} className="min-w-0 rounded-2xl border bg-card p-4">
      <h2 className="text-lg font-bold">{chart.title}</h2><details className="mt-1 text-xs text-muted-foreground"><summary className="cursor-pointer">Basis / coverage · {unit === "gbp" ? "GBP" : unit === "hours" ? "Hours" : "Record counts"}</summary><p className="mt-1">{chart.note}</p></details>
      {unknown > 0 && <p className="mt-2 text-xs font-semibold">{unknown} categories have unrecorded values; gaps are not zero.</p>}
      {hasValues ? <div className="mt-3 min-w-0" aria-hidden="true"><ResponsiveContainer width="100%" height={chart.kind === "donut" ? 240 : Math.max(200, chart.rows.length * 32)}>
        {chart.kind === "donut" ? <PieChart><Pie data={chart.rows} dataKey="value" nameKey="label" innerRadius={55} outerRadius={88} isAnimationActive={false}>{chart.rows.map((row, index) => <Cell key={row.label} fill={colours[index % colours.length]} />)}</Pie><Tooltip formatter={value => typeof value === "number" ? format(value) : String(value)} /><Legend wrapperStyle={{ fontSize: 12 }} formatter={value => `${String(value)}: ${format(chart.rows.find(row => row.label === value)?.value ?? null)}`} /></PieChart> :
          <BarChart data={chart.rows} layout="vertical" margin={{ left: 0, right: 28, top: 8, bottom: 8 }}><CartesianGrid strokeDasharray="3 3" className="stroke-border" /><XAxis type="number" allowDecimals={unit !== "count"} tick={{ fontSize: 10, fill: "var(--foreground)" }} /><YAxis type="category" dataKey="label" width={135} tick={{ fontSize: 11, fill: "var(--foreground)" }} tickFormatter={value => String(value).length > 25 ? `${String(value).slice(0, 23)}...` : String(value)} /><ReferenceLine x={0} stroke="#64748B" /><Tooltip formatter={value => typeof value === "number" ? format(value) : String(value)} /><Legend wrapperStyle={{ fontSize: 12 }} /><Bar name={chart.valueLabel ?? (unit === "hours" ? "Known planned hours" : unit === "gbp" ? "Known GBP" : "Records")} dataKey="value" fill={colours[0]} radius={[0, 3, 3, 0]} isAnimationActive={false} />{chart.comparisonLabel && <Bar name={chart.comparisonLabel} dataKey="comparison" fill={colours[1]} radius={[0, 3, 3, 0]} isAnimationActive={false} />}</BarChart>}
      </ResponsiveContainer></div> : <p className="my-8 text-sm text-muted-foreground">No non-zero recorded values in this view. See recorded zero / unknown values below.</p>}
      <details className="mt-3 text-sm"><summary className="cursor-pointer font-semibold">Chart values / accessible table</summary><div className="mt-2 overflow-x-auto"><table className="w-full text-left text-xs"><caption className="sr-only">{chart.title} ({unit})</caption><thead><tr><th className="p-2" scope="col">Category</th><th className="p-2" scope="col">{chart.valueLabel ?? "Recorded value"}</th>{chart.comparisonLabel && <th className="p-2" scope="col">{chart.comparisonLabel}</th>}</tr></thead><tbody>{chart.rows.map(row => <tr className="border-t" key={row.label}><th className="p-2 font-normal" scope="row">{row.label}</th><td className="p-2 tabular-nums">{format(row.value)}</td>{chart.comparisonLabel && <td className="p-2 tabular-nums">{format(row.comparison ?? null)}</td>}</tr>)}</tbody></table></div></details>
    </section>;
  })}</div>;
}
