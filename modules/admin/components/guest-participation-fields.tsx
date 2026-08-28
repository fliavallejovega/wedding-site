"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { WeddingEvent } from "@/lib/wedding-events/types";
import type { ParticipationFormState } from "@/lib/wedding-events/parse-participation-form";

export type { ParticipationFormState };

function buildParticipationState(
  events: WeddingEvent[],
  initial: ParticipationFormState | undefined,
  defaultMaxAttendees: number
): ParticipationFormState {
  const state: ParticipationFormState = {};
  for (const ev of events.filter((e) => e.is_active)) {
    const row = initial?.[ev.id];
    state[ev.id] = {
      invited: row?.invited ?? ev.is_primary,
      max_attendees: row?.max_attendees ?? defaultMaxAttendees,
    };
  }
  return state;
}

export function GuestParticipationFields({
  events,
  initial,
  defaultMaxAttendees,
}: {
  events: WeddingEvent[];
  initial?: ParticipationFormState;
  defaultMaxAttendees: number;
}) {
  const active = events.filter((e) => e.is_active);
  const [state, setState] = useState(() =>
    buildParticipationState(events, initial, defaultMaxAttendees)
  );

  if (active.length === 0) return null;

  return (
    <div className="space-y-4 border-t border-neutral-100 pt-5">
      <div>
        <p className="text-sm font-medium text-neutral-900">Participación por evento</p>
        <p className="text-xs text-neutral-500 mt-0.5">
          Indica a qué eventos está invitado y el cupo de asistentes por evento.
        </p>
      </div>
      {active.map((ev) => {
        const row = state[ev.id] ?? {
          invited: ev.is_primary,
          max_attendees: defaultMaxAttendees,
        };

        return (
          <div
            key={ev.id}
            className="rounded-lg border border-neutral-200 p-4 space-y-3 bg-neutral-50/50"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-neutral-800">{ev.name}</p>
                {ev.is_primary && (
                  <p className="text-[10px] uppercase text-emerald-700">Evento primario</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Label htmlFor={`participation_${ev.id}_invited`} className="text-xs text-neutral-500">
                  Invitado
                </Label>
                <input
                  type="hidden"
                  name={`participation_${ev.id}_invited`}
                  value={row.invited ? "on" : "off"}
                />
                <input
                  type="checkbox"
                  id={`participation_${ev.id}_invited`}
                  checked={row.invited}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      [ev.id]: {
                        invited: e.target.checked,
                        max_attendees:
                          prev[ev.id]?.max_attendees ?? defaultMaxAttendees,
                      },
                    }))
                  }
                  className="h-4 w-4 rounded border-neutral-300"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`participation_${ev.id}_max`} className="text-xs">
                Máx. asistentes ({ev.name})
              </Label>
              <Input
                id={`participation_${ev.id}_max`}
                name={`participation_${ev.id}_max`}
                type="number"
                min={1}
                max={20}
                value={row.max_attendees}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    [ev.id]: {
                      invited: prev[ev.id]?.invited ?? ev.is_primary,
                      max_attendees: Math.max(1, Number(e.target.value) || 1),
                    },
                  }))
                }
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
