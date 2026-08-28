import { cn } from "@/lib/utils";
import type {
  BudgetPaymentStatus, VendorPaymentStatus, VendorContractStatus,
  PurchaseStatus, TaskStatus, TaskPriority, DayEventStatus,
} from "@/types/database";

type AnyStatus =
  | BudgetPaymentStatus | VendorPaymentStatus | VendorContractStatus
  | PurchaseStatus | TaskStatus | TaskPriority | DayEventStatus;

const STATUS_CONFIG: Record<string, { label: string; className: string }> = {
  // budget / vendor payment
  not_started: { label: "Sin iniciar",    className: "bg-neutral-100 text-neutral-600" },
  partial:     { label: "Parcial",        className: "bg-amber-100 text-amber-700" },
  paid:        { label: "Pagado",         className: "bg-emerald-100 text-emerald-700" },
  overdue:     { label: "Vencido",        className: "bg-red-100 text-red-700" },
  cancelled:   { label: "Cancelado",      className: "bg-neutral-200 text-neutral-500 line-through" },
  // vendor contract
  pending:     { label: "Pendiente",      className: "bg-amber-100 text-amber-700" },
  sent:        { label: "Enviado",        className: "bg-blue-100 text-blue-700" },
  signed:      { label: "Firmado",        className: "bg-emerald-100 text-emerald-700" },
  // purchases
  needed:      { label: "Necesario",      className: "bg-rose-100 text-rose-700" },
  quoted:      { label: "Cotizado",       className: "bg-violet-100 text-violet-700" },
  ordered:     { label: "Pedido",         className: "bg-blue-100 text-blue-700" },
  purchased:   { label: "Comprado",       className: "bg-teal-100 text-teal-700" },
  delivered:   { label: "Entregado",      className: "bg-emerald-100 text-emerald-700" },
  // tasks
  todo:        { label: "Pendiente",      className: "bg-neutral-100 text-neutral-600" },
  in_progress: { label: "En progreso",    className: "bg-blue-100 text-blue-700" },
  blocked:     { label: "Bloqueado",      className: "bg-red-100 text-red-700" },
  done:        { label: "Listo",          className: "bg-emerald-100 text-emerald-700" },
  // priority
  low:         { label: "Baja",           className: "bg-neutral-100 text-neutral-500" },
  medium:      { label: "Media",          className: "bg-amber-100 text-amber-600" },
  high:        { label: "Alta",           className: "bg-orange-100 text-orange-700" },
  critical:    { label: "Crítica",        className: "bg-red-100 text-red-700 font-semibold" },
  // day event
  active:      { label: "Activo",         className: "bg-blue-100 text-blue-700 animate-pulse" },
  completed:   { label: "Completado",     className: "bg-emerald-100 text-emerald-700" },
  delayed:     { label: "Retrasado",      className: "bg-orange-100 text-orange-700" },
  skipped:     { label: "Omitido",        className: "bg-neutral-200 text-neutral-500" },
};

interface Props {
  status: AnyStatus;
  size?: "xs" | "sm";
}

export function StatusBadge({ status, size = "sm" }: Props) {
  const config = STATUS_CONFIG[status] ?? { label: status, className: "bg-neutral-100 text-neutral-600" };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full font-medium",
        size === "xs" ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-0.5 text-xs",
        config.className
      )}
    >
      {config.label}
    </span>
  );
}
