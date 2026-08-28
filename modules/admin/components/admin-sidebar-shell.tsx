import { getWeddingEventsAdmin, isMultiEventSchemaReady } from "@/lib/wedding-events/queries";
import { isMultiEventWeddingEnabled } from "@/lib/feature-flags/multi-event-wedding";
import { AdminSidebar } from "@/modules/admin/components/admin-sidebar";

export async function AdminSidebarShell() {
  const [events, schemaReady] = await Promise.all([
    getWeddingEventsAdmin(),
    isMultiEventSchemaReady(),
  ]);
  const multiEventEnabled = isMultiEventWeddingEnabled();

  return (
    <AdminSidebar
      events={events}
      multiEventEnabled={multiEventEnabled}
      schemaReady={schemaReady}
    />
  );
}
