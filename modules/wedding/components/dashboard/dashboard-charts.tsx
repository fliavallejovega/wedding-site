"use client";

import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
} from "recharts";

interface PieEntry { name: string; value: number; color: string; }
interface AreaEntry { date: string; amount: number; }

function fmt(n: number) {
  if (n >= 1000) return `$${(n / 1000).toFixed(1)}k`;
  return `$${n.toFixed(0)}`;
}

export function BudgetPieChart({ data }: { data: PieEntry[] }) {
  if (data.length === 0) return <div className="h-48 flex items-center justify-center text-xs text-neutral-400">Sin datos</div>;
  return (
    <ResponsiveContainer width="100%" height={200}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={75} innerRadius={40}>
          {data.map((d, i) => <Cell key={i} fill={d.color} />)}
        </Pie>
        <Tooltip formatter={(v: unknown) => fmt(Number(v))} />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function PaymentsAreaChart({ data }: { data: AreaEntry[] }) {
  if (data.length === 0) return <div className="h-48 flex items-center justify-center text-xs text-neutral-400">Sin datos</div>;
  return (
    <ResponsiveContainer width="100%" height={200}>
      <AreaChart data={data} margin={{ top: 5, right: 5, bottom: 5, left: 0 }}>
        <defs>
          <linearGradient id="colorPaid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#6E7B63" stopOpacity={0.3} />
            <stop offset="95%" stopColor="#6E7B63" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
        <XAxis dataKey="date" tick={{ fontSize: 9 }} />
        <YAxis tickFormatter={fmt} tick={{ fontSize: 9 }} />
        <Tooltip formatter={(v: unknown) => fmt(Number(v))} />
        <Area type="monotone" dataKey="amount" name="Pagado" stroke="#6E7B63" fill="url(#colorPaid)" strokeWidth={2} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
