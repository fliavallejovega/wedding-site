import { requireAdmin } from "@/lib/auth/session";
import { adminClient } from "@/lib/supabase/admin";
import { resolveEventPageContext } from "@/lib/wedding-events/legacy-redirects";
import { getBingoChallengesForEvent } from "@/modules/bingo/queries/bingo";
import { BingoAdminClient } from "@/app/(admin)/admin/wedding/bingo/bingo-admin-client";
import type { BingoChallenge } from "@/types/database";

export const metadata = { title: "Bingo de fotos — Boda" };

export default async function EventBingoPage({
  params,
}: {
  params: Promise<{ eventSlug: string }>;
}) {
  await requireAdmin();
  const { eventSlug } = await params;
  const { event } = await resolveEventPageContext(eventSlug, "/admin/wedding/bingo");

  const challenges = await getBingoChallengesForEvent(event.id);

  const challengeIds = challenges.map((c) => c.id);
  let completionsRaw: { challenge_id: string; guest_id: string }[] = [];
  if (challengeIds.length > 0) {
    const { data } = await adminClient
      .from("bingo_completions")
      .select("challenge_id, guest_id")
      .in("challenge_id", challengeIds);
    completionsRaw = data ?? [];
  }

  const completionsByChallenge = new Map<string, number>();
  for (const c of completionsRaw) {
    completionsByChallenge.set(c.challenge_id, (completionsByChallenge.get(c.challenge_id) ?? 0) + 1);
  }

  const totalGuests = new Set(completionsRaw.map((c) => c.guest_id)).size;
  const totalCompletions = completionsRaw.length;

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-10">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">Bingo de fotos — {event.name}</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Gestiona los retos del bingo (3 cartones base + 3 de Party Mode) de este evento.
        </p>
        <div className="mt-4 flex gap-6 text-sm">
          <span className="font-medium text-neutral-700">
            {totalGuests}{" "}
            <span className="font-normal text-neutral-500">invitados participando</span>
          </span>
          <span className="font-medium text-neutral-700">
            {totalCompletions}{" "}
            <span className="font-normal text-neutral-500">retos completados</span>
          </span>
        </div>
      </div>

      <BingoAdminClient
        challenges={(challenges ?? []) as BingoChallenge[]}
        completionsByChallenge={Object.fromEntries(completionsByChallenge)}
        eventName={event.name}
        eventId={event.id}
      />
    </div>
  );
}
