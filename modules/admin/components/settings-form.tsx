"use client";

import { useTransition, useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { updateSettingsAction } from "@/modules/admin/actions/settings";
import { InvitationTypographyPanel } from "@/modules/admin/components/invitation-typography-panel";

type SwitchKey =
  | "gallery_enabled"
  | "moderation_enabled"
  | "public_gallery_enabled"
  | "gallery_public_uploads_enabled"
  | "music_enabled"
  | "luxury_hub_pwa_enabled";

// The per-template color keys stored in the ThemeConfig JSON
type TemplateColorKey =
  | "background_color"
  | "text_color"
  | "heading_color"
  | "accent_color"
  | "divider_color"
  | "hero_color"
  | "band_color";

const TEMPLATE_COLOR_FIELDS: {
  key: TemplateColorKey;
  label: string;
  hint: string;
}[] = [
  { key: "background_color", label: "Fondo", hint: "Secciones" },
  { key: "text_color", label: "Texto", hint: "Cuerpo" },
  { key: "heading_color", label: "Encabezados", hint: "Títulos" },
  { key: "accent_color", label: "Acento", hint: "Botones" },
  { key: "divider_color", label: "Separadores", hint: "Líneas" },
  { key: "hero_color", label: "Hero", hint: "Rey · sage" },
  { key: "band_color", label: "Cierre", hint: "Rey · salmón" },
];

const EMPTY_TEMPLATE_COLORS: Record<TemplateColorKey, string> = {
  background_color: "",
  text_color: "",
  heading_color: "",
  accent_color: "",
  divider_color: "",
  hero_color: "",
  band_color: "",
};

interface SettingsFormProps {
  settings: Record<string, string>;
}

/** Parse the per-template JSON config into a map of color key → hex */
function parseTemplateColors(raw: string): Record<TemplateColorKey, string> {
  try {
    const parsed = JSON.parse(raw || "{}");
    return parsed as Record<TemplateColorKey, string>;
  } catch {
    return {} as Record<TemplateColorKey, string>;
  }
}

/** Resolve what value to show in a template color picker:
 *  explicit override → global fallback → hardcoded default */
function resolveTemplateColor(
  override: string | undefined,
  globalColors: Record<string, string>,
  key: TemplateColorKey
): string {
  if (override) return override;
  // Map template keys to global setting keys
  const globalMap: Record<TemplateColorKey, string> = {
    background_color: globalColors["background_color"] ?? "#E4DED6",
    text_color: globalColors["secondary_color"] ?? "#545454",
    heading_color: globalColors["primary_color"] ?? "#6E7B63",
    accent_color: globalColors["accent_color"] ?? "#96A493",
    divider_color: globalColors["divider_color"] ?? "#A49C90",
    hero_color: "#AAC6B4",
    band_color: "#E0937C",
  };
  return globalMap[key];
}

export function SettingsForm({ settings }: SettingsFormProps) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [colors, setColors] = useState<Record<string, string>>({
    primary_color: settings["primary_color"] ?? "#6E7B63",
    secondary_color: settings["secondary_color"] ?? "#545454",
    accent_color: settings["accent_color"] ?? "#96A493",
    background_color: settings["background_color"] ?? "#E4DED6",
    divider_color: settings["divider_color"] ?? "#A49C90",
  });

  // Per-template color overrides (unpacked from JSON)
  const [templateAColors, setTemplateAColors] = useState<
    Record<TemplateColorKey, string>
  >(() => {
    const base = parseTemplateColors(settings["invitation_a_theme_config"] ?? "{}");
    return {
      ...EMPTY_TEMPLATE_COLORS,
      background_color: base.background_color ?? "",
      text_color: base.text_color ?? "",
      heading_color: base.heading_color ?? "",
      accent_color: base.accent_color ?? "",
      divider_color: base.divider_color ?? "",
      hero_color: base.hero_color ?? "",
      band_color: base.band_color ?? "",
    };
  });

  const [templateBColors, setTemplateBColors] = useState<
    Record<TemplateColorKey, string>
  >(() => {
    const base = parseTemplateColors(settings["invitation_b_theme_config"] ?? "{}");
    return {
      ...EMPTY_TEMPLATE_COLORS,
      background_color: base.background_color ?? "",
      text_color: base.text_color ?? "",
      heading_color: base.heading_color ?? "",
      accent_color: base.accent_color ?? "",
      divider_color: base.divider_color ?? "",
      hero_color: base.hero_color ?? "",
      band_color: base.band_color ?? "",
    };
  });

  // Controlled state for plain text/select fields (avoids Base UI uncontrolled warning)
  const [strings, setStrings] = useState({
    site_title:    settings["site_title"]    ?? "",
    couple_names:  settings["couple_names"]  ?? "",
    wedding_date:  settings["wedding_date"]  ?? "",
    ceremony_time: settings["ceremony_time"] ?? "",
    gallery_title: settings["gallery_title"] ?? "Galería",
    gallery_subtitle: settings["gallery_subtitle"] ?? "",
    invitation_style_preset:
      settings["invitation_style_preset"] ?? "modern_luxury",
  });

  function setStr(key: keyof typeof strings, value: string) {
    setStrings((prev) => ({ ...prev, [key]: value }));
  }

  const [switches, setSwitches] = useState<Record<SwitchKey, boolean>>({
    gallery_enabled: settings["gallery_enabled"] === "true",
    moderation_enabled: settings["moderation_enabled"] === "true",
    public_gallery_enabled: settings["public_gallery_enabled"] === "true",
    gallery_public_uploads_enabled:
      settings["gallery_public_uploads_enabled"] === "true",
    music_enabled: settings["music_enabled"] !== "false",
    luxury_hub_pwa_enabled: settings["luxury_hub_pwa_enabled"] !== "false",
  });

  function handleSwitch(key: SwitchKey, value: boolean) {
    setSwitches((prev) => ({ ...prev, [key]: value }));
  }

  /** Serialise per-template colors: omit keys whose value is empty (inherits from global) */
  function serializeTemplateColors(
    overrides: Record<TemplateColorKey, string>
  ): string {
    const out: Partial<Record<TemplateColorKey, string>> = {};
    for (const [k, v] of Object.entries(overrides)) {
      if (v && /^#[0-9a-fA-F]{6}$/.test(v)) {
        out[k as TemplateColorKey] = v;
      }
    }
    return JSON.stringify(out);
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const formData = new FormData(e.currentTarget);

    for (const [key, value] of Object.entries(switches)) {
      formData.set(key, String(value));
    }

    // Inject serialised per-template JSON
    formData.set("invitation_a_theme_config", serializeTemplateColors(templateAColors));
    formData.set("invitation_b_theme_config", serializeTemplateColors(templateBColors));

    startTransition(async () => {
      const result = await updateSettingsAction(formData);
      if ("error" in result) {
        setError(result.error);
        toast.error(result.error);
      } else {
        toast.success("Configuración guardada.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-10 max-w-2xl">
      {/* ── General ──────────────────────────────────────────── */}
      <section className="space-y-4">
        <SectionHeading>General</SectionHeading>

        <Field label="Título del sitio" htmlFor="site_title">
          <Input
            id="site_title"
            name="site_title"
            value={strings.site_title}
            onChange={(e) => setStr("site_title", e.target.value)}
            placeholder="Our Wedding"
            disabled={isPending}
          />
        </Field>

        <Field label="Nombres de la pareja" htmlFor="couple_names">
          <Input
            id="couple_names"
            name="couple_names"
            value={strings.couple_names}
            onChange={(e) => setStr("couple_names", e.target.value)}
            placeholder="Ana & Carlos"
            disabled={isPending}
          />
        </Field>

        <Field label="Fecha de la boda" htmlFor="wedding_date">
          <Input
            id="wedding_date"
            name="wedding_date"
            type="date"
            value={strings.wedding_date}
            onChange={(e) => setStr("wedding_date", e.target.value)}
            disabled={isPending}
          />
        </Field>

        <Field label="Hora de la boda (predeterminada)" htmlFor="ceremony_time">
          <Input
            id="ceremony_time"
            name="ceremony_time"
            value={strings.ceremony_time}
            onChange={(e) => setStr("ceremony_time", e.target.value)}
            placeholder="Ej. 4:00 p. m."
            disabled={isPending}
          />
          <p className="mt-1 text-xs text-neutral-500">
            Aplica cuando un evento no tiene hora propia en Contenido → Religiosa / Civil → Countdown.
          </p>
        </Field>
      </section>

      <Separator />

      {/* ── Gallery ──────────────────────────────────────────── */}
      <section className="space-y-4">
        <SectionHeading>Galería</SectionHeading>

        <Field label="Título de la galería" htmlFor="gallery_title">
          <Input
            id="gallery_title"
            name="gallery_title"
            value={strings.gallery_title}
            onChange={(e) => setStr("gallery_title", e.target.value)}
            placeholder="Galería"
            disabled={isPending}
          />
        </Field>

        <Field label="Subtítulo de la galería" htmlFor="gallery_subtitle">
          <Input
            id="gallery_subtitle"
            name="gallery_subtitle"
            value={strings.gallery_subtitle}
            onChange={(e) => setStr("gallery_subtitle", e.target.value)}
            placeholder="Comparte tus momentos favoritos"
            disabled={isPending}
          />
        </Field>

        {(
          [
            {
              key: "gallery_enabled" as SwitchKey,
              label: "Galería activa",
              description: "Permite a los invitados ver la galería en vivo",
            },
            {
              key: "moderation_enabled" as SwitchKey,
              label: "Moderación",
              description: "Requiere aprobación admin antes de publicar fotos",
            },
            {
              key: "public_gallery_enabled" as SwitchKey,
              label: "Galería pública",
              description: "Permite ver la galería sin iniciar sesión",
            },
            {
              key: "gallery_public_uploads_enabled" as SwitchKey,
              label: "Subidas públicas",
              description: "Permite subir fotos sin iniciar sesión",
            },
            {
              key: "luxury_hub_pwa_enabled" as SwitchKey,
              label: "Instalar app (luxury)",
              description:
                "Muestra en el hub la opción de guardar acceso en la pantalla de inicio",
            },
          ] as const
        ).map(({ key, label, description }) => (
          <div key={key} className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-neutral-800">{label}</p>
              <p className="text-xs text-neutral-500">{description}</p>
            </div>
            <Switch
              checked={switches[key]}
              onCheckedChange={(v) => handleSwitch(key, v)}
              disabled={isPending}
            />
          </div>
        ))}
      </section>

      <Separator />

      {/* ── Apariencia ───────────────────────────────────────── */}
      <section className="space-y-8">
        <SectionHeading>Apariencia</SectionHeading>

        {/* ── Estilo de invitación (preset) ── */}
        <div className="space-y-3">
          <div>
            <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wide">
              Estilo de invitación
            </p>
            <p className="text-xs text-neutral-400 mt-0.5">
              Define paleta, tipografía, texturas y la intensidad de las
              animaciones de toda la invitación.
            </p>
          </div>
          <Field label="Estilo" htmlFor="invitation_style_preset">
            <select
              id="invitation_style_preset"
              name="invitation_style_preset"
              value={strings.invitation_style_preset}
              onChange={(e) => setStr("invitation_style_preset", e.target.value)}
              disabled={isPending}
              className="w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-neutral-400 disabled:opacity-50"
            >
              <option value="modern_luxury">
                Modern Luxury — negro, blanco y champagne (cinemático)
              </option>
              <option value="editorial_vogue">
                Editorial Vogue — marfil con dorado sutil (revista)
              </option>
              <option value="old_money">
                European Old Money — papel, oro viejo y monograma
              </option>
              <option value="rey">
                Rey — pastel romántico (sage, blush, terracota)
              </option>
              <option value="memories">
                Memories — vertical mobile, crema y verde olivo, fotos rasgadas
              </option>
            </select>
          </Field>
        </div>

        {/* ── Paleta global ── */}
        <div className="space-y-3">
          <div>
            <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wide">
              Paleta de colores global
            </p>
            <p className="text-xs text-neutral-400 mt-0.5">
              Base para todas las páginas. Los overrides por invitación la sobreescriben.
            </p>
          </div>

          {/* Palette preview strip */}
          <div className="flex h-8 rounded-lg overflow-hidden border border-neutral-200">
            {(["primary_color", "secondary_color", "accent_color", "background_color", "divider_color"] as const).map(
              (k) => (
                <div
                  key={k}
                  className="flex-1 transition-colors duration-300"
                  style={{ backgroundColor: colors[k] }}
                  title={colors[k]}
                />
              )
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            {(
              [
                { key: "primary_color", label: "Encabezados" },
                { key: "secondary_color", label: "Texto" },
                { key: "accent_color", label: "Acento" },
                { key: "background_color", label: "Fondo" },
                { key: "divider_color", label: "Separadores" },
              ] as const
            ).map(({ key, label }) => (
              <div key={key} className="space-y-1.5">
                <Label htmlFor={key} className="text-xs">
                  {label}
                </Label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    id={key}
                    name={key}
                    value={colors[key] ?? "#000000"}
                    onChange={(e) =>
                      setColors((prev) => ({ ...prev, [key]: e.target.value }))
                    }
                    disabled={isPending}
                    className="h-9 w-10 rounded border border-neutral-200 cursor-pointer p-0.5 disabled:opacity-50"
                  />
                  <span className="font-mono text-[11px] text-neutral-500 select-all">
                    {colors[key]}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── Tipografía invitación ── */}
        <InvitationTypographyPanel embedded />

        {/* ── Música ── */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-neutral-800">Música activada</p>
            <p className="text-xs text-neutral-500">
              Muestra el botón de audio en las invitaciones
            </p>
          </div>
          <Switch
            checked={switches["music_enabled"]}
            onCheckedChange={(v) => handleSwitch("music_enabled", v)}
            disabled={isPending}
          />
        </div>

        <Separator />

        {/* ── Per-template color overrides ── */}
        <div className="space-y-6">
          <div>
            <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wide">
              Paleta por tipo de invitación
            </p>
            <p className="text-xs text-neutral-400 mt-0.5">
              Deja un color en blanco para heredar de la paleta global.
            </p>
          </div>

          {/* Template A */}
          <TemplateColorSection
            title="Invitación A"
            colors={templateAColors}
            globalColors={colors}
            onChange={setTemplateAColors}
            disabled={isPending}
          />

          {/* Template B */}
          <TemplateColorSection
            title="Invitación B"
            colors={templateBColors}
            globalColors={colors}
            onChange={setTemplateBColors}
            disabled={isPending}
          />
        </div>
      </section>

      {error && (
        <div className="rounded-md bg-red-50 border border-red-200 px-3 py-2">
          <p className="text-xs text-red-600">{error}</p>
        </div>
      )}

      <Button type="submit" disabled={isPending}>
        {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Guardar configuración
      </Button>
    </form>
  );
}

// ── Template Color Section ────────────────────────────────────────────────────

function TemplateColorSection({
  title,
  colors,
  globalColors,
  onChange,
  disabled,
}: {
  title: string;
  colors: Record<TemplateColorKey, string>;
  globalColors: Record<string, string>;
  onChange: (v: Record<TemplateColorKey, string>) => void;
  disabled: boolean;
}) {
  const hasOverride = Object.values(colors).some((v) => v !== "");

  // Preview: resolve each color for the strip
  const previewColors = TEMPLATE_COLOR_FIELDS.map(({ key }) =>
    resolveTemplateColor(colors[key], globalColors, key)
  );

  return (
    <div className="rounded-xl border border-neutral-200 p-4 space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-neutral-800">{title}</p>
        {hasOverride && (
          <button
            type="button"
            onClick={() => onChange({ ...EMPTY_TEMPLATE_COLORS })}
            className="text-xs text-neutral-400 hover:text-red-500 transition-colors"
          >
            Limpiar overrides
          </button>
        )}
      </div>

      {/* Preview strip */}
      <div className="flex h-6 rounded-md overflow-hidden border border-neutral-200">
        {previewColors.map((c, i) => (
          <div
            key={i}
            className="flex-1 transition-colors duration-300"
            style={{ backgroundColor: c }}
            title={c}
          />
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {TEMPLATE_COLOR_FIELDS.map(({ key, label, hint }) => {
          const resolvedGlobal = resolveTemplateColor("", globalColors, key);
          const hasValue = colors[key] !== "";
          return (
            <div key={key} className="space-y-1">
              <p className="text-[11px] font-medium text-neutral-600">
                {label}
                <span className="ml-1 text-neutral-400 font-normal">({hint})</span>
              </p>
              <div className="flex items-center gap-1.5">
                <div className="relative">
                  <input
                    type="color"
                    value={colors[key] || resolvedGlobal}
                    onChange={(e) =>
                      onChange({ ...colors, [key]: e.target.value })
                    }
                    disabled={disabled}
                    className="h-8 w-9 rounded border border-neutral-200 cursor-pointer p-0.5 disabled:opacity-50"
                  />
                  {!hasValue && (
                    <div
                      className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-neutral-300 border border-white"
                      title="Heredado del global"
                    />
                  )}
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="font-mono text-[10px] text-neutral-500 leading-none">
                    {colors[key] || "—global—"}
                  </span>
                  {hasValue && (
                    <button
                      type="button"
                      onClick={() => onChange({ ...colors, [key]: "" })}
                      className="text-[10px] text-neutral-400 hover:text-red-500 leading-none text-left"
                    >
                      heredar
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-sm font-semibold text-neutral-700 uppercase tracking-wide">
      {children}
    </h2>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}
