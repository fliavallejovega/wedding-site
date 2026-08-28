import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { requireAdmin } from "@/lib/auth/session";

export async function GET() {
  try {
    await requireAdmin();
  } catch {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const rows = [
    {
      nombre: "María García",
      telefono: "+50760001234",
      email: "maria@email.com",
      lado: "novia",
      tipo_invitacion: "invitation_type_a",
      max_acompanantes: 2,
      notas: "Mesa cerca del escenario",
    },
    {
      nombre: "Carlos Pérez",
      telefono: "+50761005678",
      email: "carlos@email.com",
      lado: "novio",
      tipo_invitacion: "invitation_type_b",
      max_acompanantes: 1,
      notas: "",
    },
  ];

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Invitados");

  // Set column widths
  ws["!cols"] = [
    { wch: 25 }, // nombre
    { wch: 18 }, // telefono
    { wch: 28 }, // email
    { wch: 10 }, // lado
    { wch: 22 }, // tipo_invitacion
    { wch: 18 }, // max_acompanantes
    { wch: 30 }, // notas
  ];

  const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

  return new NextResponse(buffer, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="plantilla-invitados.xlsx"',
    },
  });
}
