import { redirect, notFound } from "next/navigation";

export const metadata = { title: "Edit Content — CMS" };

export default async function EditContentPage({
  params,
}: {
  params: Promise<{ typeSlug: string }>;
}) {
  const { typeSlug } = await params;

  if (typeSlug === "invitation_type_a") {
    redirect("/admin/content/event/religious#invitacion-compartida");
  }

  if (typeSlug === "invitation_type_b") {
    redirect("/admin/content/event/religious#fiesta-privada");
  }

  notFound();
}
