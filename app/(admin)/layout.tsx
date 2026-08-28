import "@/app/styles/admin.css";
import { requireAdmin } from "@/lib/auth/session";
import { AdminSidebarShell } from "@/modules/admin/components/admin-sidebar-shell";
import { AdminMain } from "@/modules/admin/components/admin-main";
import { PartyModeAdminBar } from "@/modules/admin/components/party-mode-admin-bar";
import { AppToaster } from "@/components/shared/app-toaster";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAdmin();

  return (
    <div className="flex h-screen overflow-hidden bg-neutral-50">
      <AdminSidebarShell />
      <AdminMain partyBar={<PartyModeAdminBar />}>{children}</AdminMain>
      <AppToaster />
    </div>
  );
}
