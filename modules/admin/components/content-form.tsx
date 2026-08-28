"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { upsertContentAction } from "@/modules/admin/actions/content";
import {
  logAudioDebug,
  logAudioHydration,
  logAudioReset,
  logAudioSave,
  logAudioState,
  logAudioTab,
} from "@/lib/admin/debug-audio-upload";
import type { InvitationContent } from "@/modules/invitation/queries";
import {
  createInitialAudioDraftsState,
  resolveEffectiveAudioValue,
  resolveServerAudioUrl,
  type AudioDraftsState,
  type AudioLane,
} from "@/lib/invitation/resolve-effective-audio-value";
import {
  getEditorFieldsForTab,
  getPersistedKeysForTypeSlug,
  INVITATION_CONTENT_FIELDS,
  type EditorSection,
  type InvitationFieldDef,
  type InvitationTypeSlug,
} from "@/modules/invitations/content-schema";
import { cn } from "@/lib/utils";
import { VenueMapPicker } from "./venue-map-picker";
import { CoverImageUpload } from "./cover-image-upload";
import { AudioUploadField } from "./audio-upload-field";
import { GuestExperienceEditor } from "./guest-experience-editor";
import { getFieldFontRole } from "@/lib/invitation/field-typography";
import { InvitationFieldFontControl } from "@/modules/admin/components/invitation-field-font-control";

const CUSTOM_KEYS = new Set([
  "venue_address",
  "venue_lat",
  "venue_lng",
  "reception_address",
  "reception_lat",
  "reception_lng",
  "cover_image_url",
]);

const TEXTAREA_KEYS = new Set([
  "body",
  "itinerary",
  "notes",
  "gift_note",
  "secret_message",
  "memories_love_message",
  "reception_venue",
]);

const TAB_LABELS: Record<EditorSection, string> = {
  global: "Global",
  main: "Invitación principal",
  party: "Fiesta privada",
  music: "Música",
  experience: "Experiencia",
  gallery: "Galería",
  unused: "No usado / próximamente",
};

function getPersistedAudioKeys(slug: InvitationTypeSlug): string[] {
  const persisted = new Set(getPersistedKeysForTypeSlug(slug));
  const keys = INVITATION_CONTENT_FIELDS.filter(
    (f) => f.type === "audio" && persisted.has(f.key)
  ).map((f) => f.key);
  const extras: string[] = [];
  if (slug === "invitation_type_a" && keys.includes("audio_url")) {
    extras.push("main_audio_file_url");
  }
  if (slug === "invitation_type_a") {
    extras.push("reception_audio_url", "party_audio_file_url");
  }
  if (slug === "invitation_type_b" && keys.includes("reception_audio_url")) {
    extras.push("party_audio_file_url");
  }
  return [...keys, ...extras];
}

function cmsFieldStringValue(
  field: InvitationFieldDef,
  content: InvitationContent,
  mergedStringMap: Record<string, string>
): string {
  const k = field.key;
  const raw = mergedStringMap[k];
  if (raw !== undefined) return raw;
  if (field.type === "number") {
    if (k === "audio_fade_duration_ms") return String(content.audio_fade_duration_ms);
    if (k === "audio_start_volume") return String(content.audio_start_volume);
    if (k === "audio_party_volume") return String(content.audio_party_volume);
  }
  return "";
}

function mergedPick(mergedStringMap: Record<string, string>, key: string): string {
  return mergedStringMap[key] ?? "";
}

function badgeClass(badge: InvitationFieldDef["badge"]): string {
  switch (badge) {
    case "A":
      return "bg-emerald-100 text-emerald-900 border-emerald-200";
    case "B":
      return "bg-fuchsia-100 text-fuchsia-900 border-fuchsia-200";
    case "Ambos":
      return "bg-sky-100 text-sky-900 border-sky-200";
    default:
      return "bg-neutral-100 text-neutral-600 border-neutral-200";
  }
}

function audioLaneForFieldKey(fieldKey: string): AudioLane | null {
  if (fieldKey === "audio_url") return "main";
  if (fieldKey === "reception_audio_url") return "party";
  return null;
}

interface ContentFormProps {
  typeSlug: string;
  content: InvitationContent;
  mergedStringMap: Record<string, string>;
  /** Limit tabs shown (embedded event editor). */
  visibleTabs?: EditorSection[];
  /** Hides redundant navigation when embedded in event pages. */
  embedded?: boolean;
  /** Hide wedding_kind + rsvp_deadline (shown in shared Memories editor). */
  hideSharedMeta?: boolean;
}

export function ContentForm({
  typeSlug,
  content,
  mergedStringMap,
  visibleTabs,
  embedded = false,
  hideSharedMeta = false,
}: ContentFormProps) {
  const slug = typeSlug as InvitationTypeSlug;
  const router = useRouter();
  const isTypeB = slug === "invitation_type_b";
  const defaultTabList: EditorSection[] = isTypeB
    ? ["global", "party", "music", "unused", "gallery"]
    : ["global", "main", "experience", "music", "gallery", "unused"];
  const tabList = visibleTabs?.length ? visibleTabs : defaultTabList;
  const [tab, setTab] = useState<EditorSection>(
    () => tabList[0] ?? (isTypeB ? "party" : "main")
  );
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [audioDrafts, setAudioDrafts] = useState<AudioDraftsState>(createInitialAudioDraftsState);

  const serverMainResolved = resolveServerAudioUrl("main", content, mergedStringMap);
  const serverPartyResolved = resolveServerAudioUrl("party", content, mergedStringMap);

  const mainServerRef = useRef<string | null>(null);
  const partyServerRef = useRef<string | null>(null);

  useEffect(() => {
    if (mainServerRef.current === null) {
      mainServerRef.current = serverMainResolved;
      logAudioHydration("init main server URL", {
        typeSlug: slug,
        serverMainLen: serverMainResolved.length,
      });
      return;
    }
    if (mainServerRef.current !== serverMainResolved) {
      logAudioReset({
        lane: "main",
        prevLen: mainServerRef.current.length,
        nextLen: serverMainResolved.length,
        typeSlug: slug,
      });
      mainServerRef.current = serverMainResolved;
      setAudioDrafts((prev) => ({
        ...prev,
        main: { currentUrl: null, dirty: false },
      }));
    }
  }, [serverMainResolved, slug]);

  useEffect(() => {
    if (partyServerRef.current === null) {
      partyServerRef.current = serverPartyResolved;
      logAudioHydration("init party server URL", {
        typeSlug: slug,
        serverPartyLen: serverPartyResolved.length,
      });
      return;
    }
    if (partyServerRef.current !== serverPartyResolved) {
      logAudioReset({
        lane: "party",
        prevLen: partyServerRef.current.length,
        nextLen: serverPartyResolved.length,
        typeSlug: slug,
      });
      partyServerRef.current = serverPartyResolved;
      setAudioDrafts((prev) => ({
        ...prev,
        party: { currentUrl: null, dirty: false },
      }));
    }
  }, [serverPartyResolved, slug]);

  const musicFields = getEditorFieldsForTab("music", slug);
  const fields = getEditorFieldsForTab(tab, slug).filter(
    (f) => f.section !== "music" && f.section !== "experience"
  );

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const formData = new FormData(e.currentTarget);

    const mainEffective = resolveEffectiveAudioValue(
      "main",
      content,
      mergedStringMap,
      audioDrafts.main
    );
    const partyEffective = resolveEffectiveAudioValue(
      "party",
      content,
      mergedStringMap,
      audioDrafts.party
    );

    const audioKeys = [
      "audio_url",
      "reception_audio_url",
      "main_audio_file_url",
      "party_audio_file_url",
    ] as const;
    const snapBefore = Object.fromEntries(
      audioKeys.map((k) => [k, formData.get(k)])
    );
    logAudioDebug("handleSubmit before audio merge", {
      typeSlug: slug,
      formDataAudio: snapBefore,
    });

    for (const key of getPersistedAudioKeys(slug)) {
      if (key === "audio_url" || key === "main_audio_file_url") {
        formData.set(key, mainEffective);
      } else if (key === "reception_audio_url" || key === "party_audio_file_url") {
        formData.set(key, partyEffective);
      }
    }

    const snapAfter = Object.fromEntries(
      audioKeys.map((k) => [k, formData.get(k)])
    );
    logAudioSave({
      typeSlug: slug,
      mainEffectiveLen: mainEffective.length,
      partyEffectiveLen: partyEffective.length,
      mainDirty: audioDrafts.main.dirty,
      partyDirty: audioDrafts.party.dirty,
      formDataAudio: snapAfter,
    });

    startTransition(async () => {
      const result = await upsertContentAction(typeSlug, formData);
      if ("error" in result) {
        setError(result.error);
        toast.error(result.error);
      } else {
        toast.success("Contenido guardado.");
        router.refresh();
      }
    });
  }

  function renderField(field: InvitationFieldDef) {
    if (CUSTOM_KEYS.has(field.key)) return null;
    const v = cmsFieldStringValue(field, content, mergedStringMap);
    const fontRole = getFieldFontRole(field);
    const fontControl = fontRole ? <InvitationFieldFontControl role={fontRole} /> : null;
    const badge = (
      <span
        className={`ml-2 text-[10px] px-1.5 py-0.5 rounded border font-medium ${badgeClass(field.badge)}`}
      >
        {field.badge}
      </span>
    );

    const labelHtmlFor = field.type === "audio" ? `${field.key}_manual` : field.key;

    const labelRow = (
      <div className="flex items-center flex-wrap gap-1">
        <Label htmlFor={labelHtmlFor}>{field.label}</Label>
        {badge}
      </div>
    );

    if (field.type === "audio") {
      const lane = audioLaneForFieldKey(field.key);
      if (!lane) return null;
      const slice = lane === "main" ? audioDrafts.main : audioDrafts.party;
      const resolved = resolveEffectiveAudioValue(lane, content, mergedStringMap, slice);
      return (
        <div key={field.key} className="space-y-1.5">
          {labelRow}
          <p className="text-xs text-neutral-500">{field.description}</p>
          <AudioUploadField
            name={field.key}
            label=""
            description=""
            value={resolved}
            onChange={(url) => {
              setAudioDrafts((prev) => ({
                ...prev,
                [lane]: { currentUrl: url, dirty: true },
              }));
              logAudioState({
                lane,
                dirty: true,
                urlLen: url.length,
                fieldKey: field.key,
              });
            }}
            disabled={isPending}
          />
        </div>
      );
    }

    if (field.type === "boolean") {
      const raw = mergedStringMap[field.key] ?? "";
      return (
        <div key={field.key} className="space-y-1.5">
          {labelRow}
          <p className="text-xs text-neutral-500">{field.description}</p>
          <select
            id={field.key}
            name={field.key}
            defaultValue={raw === "false" ? "false" : "true"}
            disabled={isPending}
            className="w-full max-w-xs border border-neutral-200 rounded-md px-3 py-2 text-sm bg-white"
          >
            <option value="true">Sí</option>
            <option value="false">No</option>
          </select>
        </div>
      );
    }

    if (field.type === "select" && field.selectOptions) {
      const raw = mergedStringMap[field.key] ?? "";
      return (
        <div key={field.key} className="space-y-1.5">
          {labelRow}
          <p className="text-xs text-neutral-500">{field.description}</p>
          <select
            id={field.key}
            name={field.key}
            defaultValue={raw || field.defaultValue}
            disabled={isPending}
            className="w-full max-w-md border border-neutral-200 rounded-md px-3 py-2 text-sm bg-white"
          >
            {field.selectOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      );
    }

    if (field.type === "textarea" || TEXTAREA_KEYS.has(field.key)) {
      return (
        <div key={field.key} className="space-y-1.5">
          {labelRow}
          {fontControl}
          <p className="text-xs text-neutral-500">{field.description}</p>
          <Textarea
            id={field.key}
            name={field.key}
            defaultValue={v}
            rows={
              field.key === "reception_venue" ? 2 : field.key.includes("party") ? 3 : 4
            }
            disabled={isPending}
            placeholder={field.placeholder}
          />
        </div>
      );
    }

    return (
      <div key={field.key} className="space-y-1.5">
        {labelRow}
        {fontControl}
        <p className="text-xs text-neutral-500">{field.description}</p>
        <Input
          id={field.key}
          name={field.key}
          type={field.type === "number" ? "number" : "text"}
          defaultValue={v}
          disabled={isPending}
          placeholder={field.placeholder}
        />
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-2xl">
      {getPersistedAudioKeys(slug).map((key) => {
        const mainVal = resolveEffectiveAudioValue(
          "main",
          content,
          mergedStringMap,
          audioDrafts.main
        );
        const partyVal = resolveEffectiveAudioValue(
          "party",
          content,
          mergedStringMap,
          audioDrafts.party
        );
        let value = "";
        if (key === "audio_url" || key === "main_audio_file_url") value = mainVal;
        else if (key === "reception_audio_url" || key === "party_audio_file_url") value = partyVal;
        return (
          <input
            key={key}
            type="hidden"
            name={key}
            value={value}
            readOnly
            aria-hidden
            onChange={() => {}}
          />
        );
      })}

      {!embedded && (
      <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 space-y-2">
        <p className="text-sm text-neutral-800 leading-relaxed">
          Este editor controla el contenido de las invitaciones. Algunos campos
          aparecen en la invitación principal, otros en la fiesta privada y otros
          son compartidos.
        </p>
        <div className="flex flex-wrap gap-2 text-[10px] font-semibold uppercase tracking-wide">
          <span className="px-2 py-1 rounded border bg-emerald-50 text-emerald-900 border-emerald-200">
            Principal
          </span>
          <span className="px-2 py-1 rounded border bg-fuchsia-50 text-fuchsia-900 border-fuchsia-200">
            Fiesta
          </span>
          <span className="px-2 py-1 rounded border bg-sky-50 text-sky-900 border-sky-200">
            Compartido
          </span>
          <span className="px-2 py-1 rounded border bg-neutral-100 text-neutral-600 border-neutral-200">
            Próximamente
          </span>
        </div>
        <div className="flex flex-wrap gap-3 text-sm">
          <Link
            href={`/admin/invitations/preview/${typeSlug}`}
            className="text-neutral-700 underline font-medium"
            target="_blank"
            rel="noreferrer"
          >
            Ver preview admin
          </Link>
          <Link href="/admin/settings" className="text-neutral-700 underline font-medium">
            Ajustes globales (nombres, fecha, música)
          </Link>
          {isTypeB && (
            <Link
              href="/admin/content/event/religious#invitacion-compartida"
              className="text-neutral-700 underline font-medium"
            >
              Editar invitación compartida (Type A)
            </Link>
          )}
        </div>
      </div>
      )}

      {/* Tipo de boda — controla la sección de paleta de colores (solo religiosa) */}
      {!hideSharedMeta && (
      <div className="rounded-xl border border-neutral-200 bg-white px-4 py-3 space-y-1.5">
        <Label htmlFor="wedding_kind">Tipo de boda (esta invitación)</Label>
        <p className="text-xs text-neutral-500">
          La <strong>Paleta de colores</strong> de vestimenta solo se muestra en
          invitaciones <strong>Religiosa</strong>. En <strong>Civil</strong> se oculta.
        </p>
        <select
          id="wedding_kind"
          name="wedding_kind"
          defaultValue={mergedStringMap["wedding_kind"] || "religiosa"}
          disabled={isPending}
          className="w-full max-w-xs border border-neutral-200 rounded-md px-3 py-2 text-sm bg-white"
        >
          <option value="religiosa">Religiosa (muestra paleta)</option>
          <option value="civil">Civil (sin paleta)</option>
        </select>

        <div className="pt-2">
          <Label htmlFor="rsvp_deadline">Fecha límite para confirmar</Label>
          <p className="text-xs text-neutral-500">
            Texto libre. Se muestra en el RSVP: «Agradecemos que confirmes antes del …».
          </p>
          <Input
            id="rsvp_deadline"
            name="rsvp_deadline"
            defaultValue={mergedStringMap["rsvp_deadline"] ?? ""}
            placeholder="1 de julio de 2026"
            disabled={isPending}
            className="max-w-xs mt-1"
          />
        </div>
      </div>
      )}

      <div
        className={cn(
          "flex flex-wrap gap-2 border-b border-neutral-200 pb-2",
          tabList.length <= 1 && "hidden"
        )}
      >
        {tabList.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => {
              logAudioTab({ from: tab, to: t, typeSlug: slug });
              setTab(t);
            }}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              tab === t
                ? "bg-neutral-900 text-white"
                : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
            }`}
          >
            {TAB_LABELS[t]}
          </button>
        ))}
      </div>

      {tab === "global" && (
        <div className="space-y-3 text-sm text-neutral-700 bg-white border border-neutral-200 rounded-xl p-5">
          <p>
            <strong>Nombres de la pareja</strong>, <strong>fecha del countdown</strong> e{" "}
            <strong>interruptor global de música</strong> son el valor por defecto en{" "}
            <Link href="/admin/settings" className="underline font-medium">
              Ajustes
            </Link>
            . Para valores distintos por boda, edítalos en{" "}
            <Link href="/admin/content/event/civil" className="underline font-medium">
              Civil
            </Link>{" "}
            o{" "}
            <Link href="/admin/content/event/religious" className="underline font-medium">
              Religiosa
            </Link>{" "}
            (sección Countdown).
          </p>
          <p className="text-xs text-neutral-500">
            La mini galería de fotos (Type A) se gestiona en la sección inferior de
            esta página.
          </p>
        </div>
      )}

      {tab === "gallery" && (
        <div className="rounded-xl border border-dashed border-neutral-300 bg-white p-5 text-sm text-neutral-700">
          {isTypeB ? (
            <p>
              La mini galería pertenece a la invitación compartida. Edítala en{" "}
              <Link
                href="/admin/content/event/religious#mini-gallery"
                className="underline font-medium"
              >
                Religiosa → mini galería
              </Link>
              .
            </p>
          ) : embedded ? (
            <>
              <p className="mb-3">
                Las fotos de la galería se administran en la sección{" "}
                <strong>Mini galería de fotos</strong> de esta página.
              </p>
              <a href="#mini-gallery" className="text-neutral-900 underline font-medium">
                Ir a mini galería
              </a>
            </>
          ) : (
            <>
              <p className="mb-3">
                Las fotos de la galería en la invitación se administran en la sección{" "}
                <strong>Mini galería de fotos</strong> debajo de este formulario.
              </p>
              <a href="#mini-gallery" className="text-neutral-900 underline font-medium">
                Ir a mini galería
              </a>
            </>
          )}
        </div>
      )}

      <div className={cn("space-y-6", tab === "music" ? "block" : "hidden")}>
        {musicFields.length === 0 ? (
          <p className="text-sm text-neutral-500">No hay campos de música.</p>
        ) : (
          musicFields.map((f) => renderField(f))
        )}
        {isTypeB && (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            Crossfade, volúmenes y aviso de volumen se configuran en la pestaña{" "}
            <strong>Música</strong> de la Invitación Type A.
          </p>
        )}
      </div>

      {!isTypeB && (
        <div className={cn("space-y-6", tab === "experience" ? "block" : "hidden")}>
          <GuestExperienceEditor content={content} />
        </div>
      )}

      {(tab === "main" || tab === "party" || tab === "music" || tab === "unused") && (
        <div className="space-y-6">
          {fields.length === 0 ? (
            tab === "music" ? null : (
              <p className="text-sm text-neutral-500">No hay campos en esta pestaña.</p>
            )
          ) : (
            fields.map((f) => renderField(f))
          )}

          {tab === "main" && !isTypeB && (
            <>
              <CoverImageUpload
                fieldName="cover_image_url"
                initialUrl={content.cover_image_url}
                label="Imagen de portada"
              />
              <VenueMapPicker
                label="Lugar de la Ceremonia"
                addressKey="venue_address"
                latKey="venue_lat"
                lngKey="venue_lng"
                initialAddress={mergedPick(mergedStringMap, "venue_address")}
                initialLat={mergedPick(mergedStringMap, "venue_lat")}
                initialLng={mergedPick(mergedStringMap, "venue_lng")}
              />
              <VenueMapPicker
                label="Lugar de la Recepción"
                addressKey="reception_address"
                latKey="reception_lat"
                lngKey="reception_lng"
                initialAddress={mergedPick(mergedStringMap, "reception_address")}
                initialLat={mergedPick(mergedStringMap, "reception_lat")}
                initialLng={mergedPick(mergedStringMap, "reception_lng")}
              />
            </>
          )}

          {tab === "party" && isTypeB && (
            <VenueMapPicker
              label="Lugar de la Fiesta Privada"
              addressKey="reception_address"
              latKey="reception_lat"
              lngKey="reception_lng"
              initialAddress={mergedPick(mergedStringMap, "reception_address")}
              initialLat={mergedPick(mergedStringMap, "reception_lat")}
              initialLng={mergedPick(mergedStringMap, "reception_lng")}
            />
          )}
        </div>
      )}

      {error && (
        <div className="rounded-md bg-red-50 border border-red-200 px-3 py-2">
          <p className="text-xs text-red-600">{error}</p>
        </div>
      )}

      <Button type="submit" disabled={isPending}>
        {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Guardar contenido
      </Button>
    </form>
  );
}
