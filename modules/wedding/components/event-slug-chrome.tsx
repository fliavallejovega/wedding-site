"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function EventSlugChrome({ eventName }: { eventName: string }) {
  const pathname = usePathname();
  if (pathname.endsWith("/seating")) return null;

  return (
    <nav className="text-xs text-neutral-500 flex items-center gap-1.5 flex-wrap">
      <Link href="/admin/wedding/dashboard" className="hover:text-neutral-800">
        Boda
      </Link>
      <span>/</span>
      <span className="font-medium text-neutral-700">{eventName}</span>
    </nav>
  );
}
