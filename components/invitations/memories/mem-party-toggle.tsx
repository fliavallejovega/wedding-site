"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import { submitAttendsPartyAction } from "@/modules/guest/actions/rsvp";

/** Toggle Sí/No independiente del RSVP principal — confirma asistencia a la fiesta. */
export function MemPartyToggle({
  initialAttendsParty,
  onAnswered,
}: {
  initialAttendsParty: boolean | null;
  onAnswered?: (value: boolean) => void;
}) {
  const [attendsParty, setAttendsParty] = useState(initialAttendsParty);
  const [error, setError] = useState<string | null>(null);

  function choose(value: boolean) {
    setError(null);
    const previous = attendsParty;
    setAttendsParty(value);
    const fd = new FormData();
    fd.set("attends_party", value ? "yes" : "no");
    submitAttendsPartyAction(fd).then((res) => {
      if ("error" in res) {
        setAttendsParty(previous);
        setError(res.error);
      } else {
        onAnswered?.(value);
      }
    });
  }

  return (
    <div className="relative z-10 mt-5 flex flex-col items-center gap-2.5">
      <p
        className="text-[13px] tracking-[0.1em] uppercase"
        style={{ fontFamily: "var(--font-sans)", color: "var(--text-muted)" }}
      >
        ¿Asistirás también a la fiesta?
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => choose(true)}
          className="flex items-center gap-1.5 rounded-full px-5 py-2 text-[13px] uppercase tracking-[0.1em] transition-all duration-200"
          style={{
            fontFamily: "var(--font-sans)",
            border: `1px solid ${attendsParty === true ? "var(--accent)" : "var(--divider)"}`,
            backgroundColor: attendsParty === true ? "var(--accent)" : "transparent",
            color: attendsParty === true ? "#FBF8F0" : "var(--text-muted)",
          }}
        >
          <Check size={13} aria-hidden />
          Sí, voy
        </button>
        <button
          type="button"
          onClick={() => choose(false)}
          className="flex items-center gap-1.5 rounded-full px-5 py-2 text-[13px] uppercase tracking-[0.1em] transition-all duration-200"
          style={{
            fontFamily: "var(--font-sans)",
            border: `1px solid ${attendsParty === false ? "var(--accent)" : "var(--divider)"}`,
            backgroundColor: attendsParty === false ? "var(--accent)" : "transparent",
            color: attendsParty === false ? "#FBF8F0" : "var(--text-muted)",
          }}
        >
          <X size={13} aria-hidden />
          No
        </button>
      </div>
      {error && (
        <p className="text-[12px]" style={{ color: "#b4543e", fontFamily: "var(--font-sans)" }}>
          {error}
        </p>
      )}
    </div>
  );
}
