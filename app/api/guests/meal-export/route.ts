import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { requireAdmin } from "@/lib/auth/session";
import { fetchAdminGuestMealRows } from "@/modules/admin/queries/guest-meal-choices";

export async function GET() {
  try {
    await requireAdmin();
  } catch {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const rows = await fetchAdminGuestMealRows();
  const sheetRows = rows.map((r) => ({
    Nombre: r.attendeeLabel,
    Grupo: r.familyGroup ?? "",
    Mesa: r.tableLabel ?? "",
    Asistente: r.attendeeSlot,
    Vegetariano: r.isVegetarian === null ? "" : r.isVegetarian ? "Sí" : "No",
    Entrada: r.entrada,
    "Entrada tipo": r.entradaDiet,
    Principal: r.principal,
    "Principal tipo": r.principalDiet,
    Postre: r.postre,
    "Postre tipo": r.postreDiet,
    Teléfono: r.phone ?? "",
    "Notas RSVP": r.notes ?? "",
    Estado: r.isComplete ? "Completo" : "Pendiente",
  }));

  const ws = XLSX.utils.json_to_sheet(sheetRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Menú banquete");

  ws["!cols"] = [
    { wch: 28 },
    { wch: 18 },
    { wch: 12 },
    { wch: 10 },
    { wch: 12 },
    { wch: 24 },
    { wch: 14 },
    { wch: 24 },
    { wch: 14 },
    { wch: 24 },
    { wch: 14 },
    { wch: 16 },
    { wch: 30 },
    { wch: 12 },
  ];

  const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  const date = new Date().toISOString().slice(0, 10);

  return new NextResponse(buffer, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="menu-banquete-${date}.xlsx"`,
    },
  });
}
