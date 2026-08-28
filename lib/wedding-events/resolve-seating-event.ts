import { getPrimaryEvent } from "./queries";

export async function resolveSeatingEventId(explicitId?: string | null): Promise<string | null> {
  if (explicitId) return explicitId;
  const primary = await getPrimaryEvent();
  return primary?.id ?? null;
}
