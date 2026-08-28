import "server-only";

import { adminClient } from "@/lib/supabase/admin";
import { isPartyModeEnabled } from "@/lib/party-mode/server";
import { orderChallengesForGuest } from "@/lib/bingo/shuffle";
import type { InvitationTypeSlug } from "@/types/database";
import type { BingoChallenge, BingoCompletion } from "@/types/database";

export type BingoPageData = {
  pageNumber: number;
  label: string;
  challenges: BingoChallenge[];
};

export type BingoLeaderboardEntry = {
  guestId: string;
  guestName: string;
  completions: number;
  bingoRows: number;
};

export type GuestHubBingo = {
  weddingEventId: string;
  pages: BingoPageData[];
  completedChallengeIds: string[];
  completedPhotosByChallengeId: Record<string, string>;
  leaderboard: BingoLeaderboardEntry[];
};

const PAGE_LABELS: Record<number, string> = {
  1: "Los Novios",
  2: "La Familia",
  3: "La Fiesta",
  4: "La Pista",
  5: "El Brindis",
  6: "La Locura",
};

function pageLabel(pageNumber: number): string {
  return PAGE_LABELS[pageNumber] ?? `Cartón ${pageNumber}`;
}

export async function getBingoData(
  guestId: string,
  weddingEventId: string,
  inviteTypeSlug: InvitationTypeSlug
): Promise<GuestHubBingo> {
  const partyModeEnabled = await isPartyModeEnabled();
  const isTypeB = inviteTypeSlug === "invitation_type_b";
  const showPartyBingo = partyModeEnabled && isTypeB;

  const challengesResult = await adminClient
    .from("bingo_challenges")
    .select("*")
    .eq("wedding_event_id", weddingEventId)
    .eq("is_active", true)
    .order("page_number")
    .order("position");

  const allChallenges = ((challengesResult.data ?? []) as BingoChallenge[]).filter(
    (c) => !c.party_only || showPartyBingo
  );
  const challengeIds = allChallenges.map((c) => c.id);

  let allCompletions: Pick<
    BingoCompletion,
    "challenge_id" | "guest_id" | "guest_name" | "completed_at" | "photo_url"
  >[] = [];

  if (challengeIds.length > 0) {
    const completionsResult = await adminClient
      .from("bingo_completions")
      .select("challenge_id, guest_id, guest_name, completed_at, photo_url")
      .in("challenge_id", challengeIds);

    allCompletions = (completionsResult.data ?? []) as typeof allCompletions;
  }

  const pageNumbers = [...new Set(allChallenges.map((c) => c.page_number))].sort(
    (a, b) => a - b
  );

  // Mismos retos para todos, distinto orden por invitado (permutación estable).
  const pages: BingoPageData[] = pageNumbers.map((pageNum) => ({
    pageNumber: pageNum,
    label: pageLabel(pageNum),
    challenges: orderChallengesForGuest(
      allChallenges.filter((c) => c.page_number === pageNum),
      guestId
    ),
  }));

  const myCompletions = allCompletions.filter((c) => c.guest_id === guestId);
  const completedChallengeIds = myCompletions.map((c) => c.challenge_id);
  const completedPhotosByChallengeId: Record<string, string> = {};
  for (const c of myCompletions) {
    if (c.photo_url) completedPhotosByChallengeId[c.challenge_id] = c.photo_url;
  }

  const leaderboard = buildLeaderboard(allChallenges, allCompletions);

  return {
    weddingEventId,
    pages,
    completedChallengeIds,
    completedPhotosByChallengeId,
    leaderboard,
  };
}

export async function getBingoChallengesForEvent(
  weddingEventId: string
): Promise<BingoChallenge[]> {
  const { data, error } = await adminClient
    .from("bingo_challenges")
    .select("*")
    .eq("wedding_event_id", weddingEventId)
    .order("page_number")
    .order("position");

  if (error) throw error;
  return (data ?? []) as BingoChallenge[];
}

function buildLeaderboard(
  challenges: BingoChallenge[],
  completions: Pick<BingoCompletion, "challenge_id" | "guest_id" | "guest_name" | "completed_at" | "photo_url">[]
): BingoLeaderboardEntry[] {
  const challengeIds = new Set(challenges.map((c) => c.id));
  const byGuest = new Map<string, { name: string; ids: Set<string> }>();

  for (const c of completions) {
    if (!challengeIds.has(c.challenge_id)) continue;
    if (!byGuest.has(c.guest_id)) {
      byGuest.set(c.guest_id, { name: c.guest_name, ids: new Set() });
    }
    byGuest.get(c.guest_id)!.ids.add(c.challenge_id);
  }

  const pageNumbers = [...new Set(challenges.map((c) => c.page_number))].sort(
    (a, b) => a - b
  );
  // Sin barajar, todos compartían cuadrícula y bastaba un array de ids. Ahora
  // cada invitado tiene la suya, así que guardamos los retos por página y
  // reconstruimos el orden de cada uno al puntuarlo.
  const challengesByPage = pageNumbers.map((p) =>
    challenges.filter((c) => c.page_number === p)
  );

  const BINGO_LINES = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
  ];

  const entries: BingoLeaderboardEntry[] = [];
  for (const [guestId, { name, ids }] of byGuest) {
    let bingoRows = 0;
    for (const pageChallenges of challengesByPage) {
      const pageIds = orderChallengesForGuest(pageChallenges, guestId).map((c) => c.id);
      for (const line of BINGO_LINES) {
        if (line.every((i) => pageIds[i] && ids.has(pageIds[i]!))) {
          bingoRows++;
        }
      }
    }
    entries.push({ guestId, guestName: name, completions: ids.size, bingoRows });
  }

  return entries
    .sort((a, b) => b.completions - a.completions || b.bingoRows - a.bingoRows)
    .slice(0, 10);
}
