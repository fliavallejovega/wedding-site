"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Check, Loader2 } from "lucide-react";
import { updateStylePresetAction } from "@/modules/admin/actions/settings";
import { STYLE_PRESETS, STYLE_PRESETS_LIST, type StylePreset } from "@/lib/theme/presets";
import { cn } from "@/lib/utils";

interface StylePresetPickerProps {
  initialPreset: StylePreset;
}

/** Small swatch row that previews each preset's core palette. */
function Swatches({ preset }: { preset: StylePreset }) {
  const p = STYLE_PRESETS[preset].palette;
  const colors = [p.bg, p.heading, p.accent, p.surface];
  return (
    <div className="flex h-6 w-full overflow-hidden rounded-md border border-neutral-200">
      {colors.map((c, i) => (
        <span key={i} className="flex-1" style={{ backgroundColor: c }} />
      ))}
    </div>
  );
}

export function StylePresetPicker({ initialPreset }: StylePresetPickerProps) {
  const [selected, setSelected] = useState<StylePreset>(initialPreset);
  const [isPending, startTransition] = useTransition();

  function choose(preset: StylePreset) {
    if (preset === selected || isPending) return;
    const previous = selected;
    setSelected(preset);
    startTransition(async () => {
      const result = await updateStylePresetAction(preset);
      if ("error" in result) {
        setSelected(previous);
        toast.error(result.error);
      } else {
        toast.success(`Estilo aplicado: ${STYLE_PRESETS[preset].label}`);
      }
    });
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {STYLE_PRESETS_LIST.map((preset) => {
        const tokens = STYLE_PRESETS[preset];
        const active = selected === preset;
        return (
          <button
            key={preset}
            type="button"
            onClick={() => choose(preset)}
            disabled={isPending}
            aria-pressed={active}
            className={cn(
              "relative flex flex-col gap-3 rounded-xl border p-4 text-left transition-all disabled:opacity-60",
              active
                ? "border-neutral-900 ring-1 ring-neutral-900"
                : "border-neutral-200 hover:border-neutral-400"
            )}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-neutral-900">
                {tokens.label}
              </span>
              {active &&
                (isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin text-neutral-500" />
                ) : (
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-neutral-900 text-white">
                    <Check className="h-3 w-3" />
                  </span>
                ))}
            </div>
            <Swatches preset={preset} />
            <p className="text-xs leading-relaxed text-neutral-500">
              {tokens.description}
            </p>
          </button>
        );
      })}
    </div>
  );
}
