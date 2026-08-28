"use client";

import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend,
} from "recharts";
import type { BudgetSummary } from "@/modules/wedding/queries/budget";

interface Props {
  data: { category: string; color: string; estimated: number; final: number; paid: number }[];
  summary: BudgetSummary;
}

function fmt(n: number) {
  if (n >= 1000) return `$${(n / 1000).toFixed(1)}k`;
  return `$${n.toFixed(0)}`;
}

export default function BudgetCharts({ data, summary }: Props) {
  const pieData = data.map((d) => ({ name: d.category, value: d.final, color: d.color }));

  return (
    <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Pie by category */}
      <div className="bg-white rounded-xl border border-neutral-200 p-5">
        <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wide mb-4">
          Distribución por rubro (gasto final)
        </p>
        <ResponsiveContainer width="100%" height={220}>
          <PieChart>
            <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={(e: { name?: string }) => (e.name ?? "").length > 14 ? (e.name ?? "").slice(0, 12) + "…" : (e.name ?? "")}>  
              {pieData.map((entry, i) => (
                <Cell key={i} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip formatter={(v: unknown) => fmt(Number(v))} />
          </PieChart>
        </ResponsiveContainer>
      </div>

      {/* Bar estimado vs final */}
      <div className="bg-white rounded-xl border border-neutral-200 p-5">
        <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wide mb-4">
          Estimado vs Gasto real (top 8)
        </p>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={data.slice(0, 8)} margin={{ top: 0, right: 0, bottom: 20, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="category" tick={{ fontSize: 9 }} angle={-30} textAnchor="end" interval={0} />
            <YAxis tickFormatter={fmt} tick={{ fontSize: 9 }} />
            <Tooltip formatter={(v: unknown) => fmt(Number(v))} />
            <Legend wrapperStyle={{ fontSize: 10 }} />
            <Bar dataKey="estimated" name="Estimado" fill="#A49C90" radius={[4, 4, 0, 0]} />
            <Bar dataKey="final" name="Final" fill="#6E7B63" radius={[4, 4, 0, 0]} />
            <Bar dataKey="paid" name="Pagado" fill="#96A493" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Progress summary */}
      <div className="lg:col-span-2 bg-white rounded-xl border border-neutral-200 p-5">
        <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wide mb-4">Resumen de ejecución</p>
        <div className="grid grid-cols-2 gap-6">
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-neutral-500">Presupuesto ejecutado</span>
              <span className="font-medium">{summary.percentExecuted}%</span>
            </div>
            <div className="h-2 rounded-full bg-neutral-100">
              <div
                className="h-2 rounded-full bg-neutral-600 transition-all"
                style={{ width: `${Math.min(summary.percentExecuted, 100)}%` }}
              />
            </div>
          </div>
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-neutral-500">Porcentaje pagado</span>
              <span className="font-medium text-emerald-700">{summary.percentPaid}%</span>
            </div>
            <div className="h-2 rounded-full bg-neutral-100">
              <div
                className="h-2 rounded-full bg-emerald-500 transition-all"
                style={{ width: `${Math.min(summary.percentPaid, 100)}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
