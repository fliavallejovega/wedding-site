import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { isMultiEventWeddingEnabled } from "@/lib/feature-flags/multi-event-wedding";
import { getWeddingEventsAdmin } from "@/lib/wedding-events/queries";
import { getEventRsvpKpis } from "@/lib/wedding-events/event-scoped-queries";
import { getEventEngagementKpis } from "@/lib/wedding-events/analytics";
import { fetchParticipationForAdmin } from "@/lib/wedding-events/participation-admin";
import { EventComparison } from "@/modules/wedding/components/dashboard/event-comparison";
import { RsvpOverviewPanelLoader } from "@/modules/admin/components/rsvp-overview-panel-loader";
import {
  computeRsvpDashboardStats,
  extendParticipationMap,
} from "@/lib/wedding-events/rsvp-dashboard";
import { getBudgetSummary, getBudgetByCategory } from "@/modules/wedding/queries/budget";
import { getVendorStats } from "@/modules/wedding/queries/vendors";
import { getPurchaseStats } from "@/modules/wedding/queries/purchases";
import { getTaskStats } from "@/modules/wedding/queries/tasks";
import { getTimelineEvents, getTimelineStats } from "@/modules/wedding/queries/timeline";
import { getPayments } from "@/modules/wedding/queries/payments";
import { KpiCard } from "@/modules/wedding/components/shared/kpi-card";
import { DashboardPieChart, DashboardAreaChart } from "@/modules/wedding/components/dashboard/dashboard-charts-wrapper";
import { BudgetTargetWidget } from "@/modules/wedding/components/dashboard/budget-target-widget";
import {
  DollarSign, CreditCard, TrendingUp, Users, CheckSquare,
  ShoppingCart, Clock, AlertTriangle, UserCheck, UserX,
} from "lucide-react";

export const metadata = { title: "Dashboard Boda — CMS" };

function fmt(n: number) {
  return new Intl.NumberFormat("es-PA", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

export default async function WeddingDashboardPage() {
  await requireAdmin();
  const supabase = await createClient();
  const multi = isMultiEventWeddingEnabled();
  const events = multi ? await getWeddingEventsAdmin() : [];
  const activeEvents = events.filter((e) => e.is_active);

  const kpisByEventId: Record<string, Awaited<ReturnType<typeof getEventRsvpKpis>>> = {};
  const engagementByEventId: Record<string, Awaited<ReturnType<typeof getEventEngagementKpis>>> = {};
  if (multi) {
    await Promise.all(
      activeEvents.map(async (ev) => {
        kpisByEventId[ev.id] = await getEventRsvpKpis(ev.id);
        engagementByEventId[ev.id] = await getEventEngagementKpis(supabase, ev.id);
      })
    );
  }

  const [budgetSummary, budgetByCategory, vendorStats, purchaseStats, taskStats, timelineEvents, payments, budgetSetting] = await Promise.all([
    getBudgetSummary(),
    getBudgetByCategory(),
    getVendorStats(),
    getPurchaseStats(),
    getTaskStats(),
    getTimelineEvents(),
    getPayments(),
    supabase.from("site_settings").select("value").eq("key", "wedding_budget_total").maybeSingle(),
  ]);

  const budgetTotal = parseFloat(budgetSetting.data?.value ?? "0") || 0;

  const timelineStats = await getTimelineStats(timelineEvents);

  const { data: guestRows } = await supabase
    .from("guests")
    .select(
      "id, name, username, side, approval_status, invitation_type_id, family_group, invitation_status, number_of_attendees"
    )
    .is("deleted_at", null);

  const guests = guestRows ?? [];
  const eventRefs = activeEvents.map((e) => ({
    id: e.id,
    slug: e.slug,
    name: e.name,
    is_primary: e.is_primary,
  }));
  const { participationByGuest, participationRsvpRows } =
    multi && activeEvents.length > 0
      ? await fetchParticipationForAdmin(activeEvents.map((e) => e.id))
      : { participationByGuest: {}, participationRsvpRows: [] };
  const participationRsvp = extendParticipationMap(
    participationByGuest,
    participationRsvpRows
  );
  const rsvpStats = computeRsvpDashboardStats({
    guests,
    activeEvents: eventRefs,
    participationByGuest: participationRsvp,
    multiEvent: multi && activeEvents.length > 0,
  });

  // Payments timeline for chart
  const paymentsByDate = payments.reduce<Record<string, number>>((acc, p) => {
    const month = p.payment_date.slice(0, 7);
    acc[month] = (acc[month] ?? 0) + p.amount;
    return acc;
  }, {});
  const paymentsChartData = Object.entries(paymentsByDate)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, amount]) => ({ date, amount }));

  const pieData = budgetByCategory.map((b) => ({ name: b.category, value: b.final, color: b.color }));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold text-neutral-900">
          {multi ? "Dashboard General" : "Dashboard de la Boda"}
        </h1>
        <p className="text-sm text-neutral-500 mt-1">
          {multi
            ? "Vista comparativa agregada de todos los eventos."
            : "Vista general del estado de la planificación."}
        </p>
      </div>

      {multi && activeEvents.length > 0 && (
        <EventComparison
          events={activeEvents}
          kpisByEventId={kpisByEventId}
          engagementByEventId={engagementByEventId}
        />
      )}

      {/* Budget target + analysis widget */}
      <section>
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-400 mb-3">Presupuesto</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
          <BudgetTargetWidget
            budgetTotal={budgetTotal}
            totalEstimated={budgetSummary.totalEstimated}
            totalFinal={budgetSummary.totalFinal}
            totalPaid={budgetSummary.totalPaid}
            totalRemaining={budgetSummary.totalRemaining}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 content-start">
            <KpiCard label="Presupuesto estimado" value={fmt(budgetSummary.totalEstimated)} icon={DollarSign} />
            <KpiCard label="Gasto final acumulado" value={fmt(budgetSummary.totalFinal)} icon={TrendingUp}
              variant={budgetSummary.overBudget > 0 ? "warning" : "default"}
              sub={budgetSummary.overBudget > 0 ? `+${fmt(budgetSummary.overBudget)} sobre presupuesto` : undefined} />
            <KpiCard label="Total pagado" value={fmt(budgetSummary.totalPaid)} icon={CreditCard} variant="success"
              sub={
                budgetSummary.totalUnlinkedPaid > 0
                  ? `${fmt(budgetSummary.totalPaidOnItems)} en rubros + ${fmt(budgetSummary.totalUnlinkedPaid)} sin rubro`
                  : `${budgetSummary.percentPaid}% del gasto final`
              } />
            <KpiCard label="Pendiente por pagar" value={fmt(budgetSummary.totalRemaining)} icon={AlertTriangle}
              variant={budgetSummary.totalRemaining > 0 ? "warning" : "success"}
              sub={budgetSummary.totalOverpaid > 0 ? `incluye ${fmt(budgetSummary.totalOverpaid)} sobrepagado en otros rubros` : undefined} />
          </div>
        </div>
      </section>

      {/* Guests KPIs — RSVP */}
      <section>
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-400 mb-3">
          Confirmación de asistencia (RSVP)
        </h2>
        <p className="text-xs text-neutral-500 mb-3">
          Respuesta del invitado en la invitación. Aprobar acceso en admin no cuenta como confirmación.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <KpiCard label="Invitados" value={rsvpStats.totalInvited} icon={Users} />
          <KpiCard label="Confirmaron" value={rsvpStats.confirmed} icon={UserCheck} variant="success" />
          <KpiCard label="Sin confirmar" value={rsvpStats.pending} icon={Clock} variant={rsvpStats.pending > 0 ? "warning" : "default"} />
          <KpiCard label="No asistirán" value={rsvpStats.declined} icon={UserX} />
          <KpiCard label="Asistentes" value={rsvpStats.totalAttendees} icon={Users} variant="success" />
        </div>
      </section>

      <RsvpOverviewPanelLoader viewAllHref="/admin/guests?rsvp=pending" />

      {/* Operations KPIs */}
      <section>
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-400 mb-3">Operaciones</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard label="Proveedores" value={vendorStats.total} icon={Users} sub={`${vendorStats.signed} contratos firmados`} />
          <KpiCard label="Pagos vencidos" value={vendorStats.overdue} icon={AlertTriangle} variant={vendorStats.overdue > 0 ? "danger" : "default"} />
          <KpiCard label="Compras críticas" value={purchaseStats.critical} icon={ShoppingCart} variant={purchaseStats.critical > 0 ? "danger" : "default"} />
          <KpiCard label="Tareas listas" value={`${taskStats.done}/${taskStats.total}`} icon={CheckSquare} variant="success" sub={`${taskStats.percentComplete}%`} />
        </div>
      </section>

      {/* Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-neutral-200 p-5">
          <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wide mb-4">Presupuesto por rubro</p>
          <DashboardPieChart data={pieData} />
        </div>
        <div className="bg-white rounded-xl border border-neutral-200 p-5">
          <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wide mb-4">Pagos por mes</p>
          <DashboardAreaChart data={paymentsChartData} />
        </div>
      </section>

      {/* Timeline preview */}
      <section>
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-400 mb-3">Timeline — alertas</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard label="Total eventos" value={timelineStats.total} icon={Clock} />
          <KpiCard label="Eventos críticos" value={timelineStats.critical} icon={AlertTriangle} variant={timelineStats.critical > 0 ? "danger" : "default"} />
          <KpiCard label="Sin responsable" value={timelineStats.withoutResponsible} icon={Users} variant={timelineStats.withoutResponsible > 0 ? "warning" : "default"} />
          <KpiCard label="Sin música (req.)" value={timelineStats.withoutMusic} icon={Clock} variant={timelineStats.withoutMusic > 0 ? "warning" : "default"} />
        </div>
      </section>

      {/* Task progress */}
      {taskStats.total > 0 && (
        <section>
          <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-400 mb-3">Progreso de tareas</h2>
          <div className="bg-white rounded-xl border border-neutral-200 p-5">
            <div className="flex justify-between text-sm mb-2">
              <span className="font-medium text-neutral-700">Completadas</span>
              <span className="font-bold">{taskStats.done}/{taskStats.total} — {taskStats.percentComplete}%</span>
            </div>
            <div className="h-3 rounded-full bg-neutral-100">
              <div className="h-3 rounded-full bg-emerald-500 transition-all" style={{ width: `${taskStats.percentComplete}%` }} />
            </div>
            {taskStats.overdue > 0 && (
              <p className="text-xs text-red-600 mt-2 flex items-center gap-1">
                <AlertTriangle className="h-3.5 w-3.5" />
                {taskStats.overdue} {taskStats.overdue === 1 ? "tarea vencida" : "tareas vencidas"}
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
