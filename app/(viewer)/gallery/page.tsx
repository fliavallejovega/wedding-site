import { redirect } from "next/navigation";
import { getPrimaryEvent } from "@/lib/wedding-events/queries";

export const metadata = { title: "Galería · Our Wedding" };

export default async function GalleryIndexPage() {
  const primary = await getPrimaryEvent();
  if (primary) {
    redirect(`/gallery/${primary.slug}`);
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8 text-center" style={{ backgroundColor: "#0c0c0c" }}>
      <p className="text-sm" style={{ color: "#6b6055" }}>Galería no disponible.</p>
    </main>
  );
}
