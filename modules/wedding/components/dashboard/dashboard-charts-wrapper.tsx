"use client";

import dynamic from "next/dynamic";

const BudgetPieChart = dynamic(() => import("./dashboard-charts").then(m => m.BudgetPieChart), { ssr: false });
const PaymentsAreaChart = dynamic(() => import("./dashboard-charts").then(m => m.PaymentsAreaChart), { ssr: false });

interface PieEntry { name: string; value: number; color: string; }
interface AreaEntry { date: string; amount: number; }

export function DashboardPieChart({ data }: { data: PieEntry[] }) {
  return <BudgetPieChart data={data} />;
}

export function DashboardAreaChart({ data }: { data: AreaEntry[] }) {
  return <PaymentsAreaChart data={data} />;
}
