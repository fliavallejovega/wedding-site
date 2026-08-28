import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

interface Props {
  label: string;
  value: string | number;
  sub?: string;
  icon?: LucideIcon;
  variant?: "default" | "warning" | "danger" | "success";
  className?: string;
}

const VARIANT_STYLES = {
  default: "border-neutral-200 bg-white",
  warning: "border-amber-200 bg-amber-50",
  danger:  "border-red-200 bg-red-50",
  success: "border-emerald-200 bg-emerald-50",
};

const ICON_STYLES = {
  default: "bg-neutral-100 text-neutral-500",
  warning: "bg-amber-100 text-amber-600",
  danger:  "bg-red-100 text-red-600",
  success: "bg-emerald-100 text-emerald-600",
};

export function KpiCard({ label, value, sub, icon: Icon, variant = "default", className }: Props) {
  return (
    <div className={cn("rounded-xl border p-5 flex items-start gap-4", VARIANT_STYLES[variant], className)}>
      {Icon && (
        <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5", ICON_STYLES[variant])}>
          <Icon className="h-4 w-4" />
        </div>
      )}
      <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-wide text-neutral-400 mb-0.5">{label}</p>
        <p className="text-2xl font-bold text-neutral-900 tabular-nums leading-none">{value}</p>
        {sub && <p className="text-xs text-neutral-400 mt-1">{sub}</p>}
      </div>
    </div>
  );
}
