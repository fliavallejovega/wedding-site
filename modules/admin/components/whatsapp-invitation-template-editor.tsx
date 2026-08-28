"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { Loader2, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { CoverImageUpload } from "@/modules/admin/components/cover-image-upload";
import {
  buildWhatsAppInvitationMessage,
  WHATSAPP_OPTIONAL_TEMPLATE_VARIABLES,
  WHATSAPP_REQUIRED_TEMPLATE_VARIABLES,
  type WhatsAppInvitationVars,
} from "@/lib/wasender/invitation-message";
import {
  resetWhatsAppInvitationTemplateAction,
  saveWhatsAppInvitationTemplateAction,
} from "@/modules/admin/actions/whatsapp-template";

interface Props {
  initialTemplate: string;
  defaultTemplate: string;
  initialWeddingTime: string;
  initialImageUrl: string;
  fallbackImageUrl: string;
  previewVars: WhatsAppInvitationVars;
}

export function WhatsAppInvitationTemplateEditor({
  initialTemplate,
  defaultTemplate,
  initialWeddingTime,
  initialImageUrl,
  fallbackImageUrl,
  previewVars,
}: Props) {
  const [template, setTemplate] = useState(initialTemplate);
  const [weddingTime, setWeddingTime] = useState(initialWeddingTime);
  const [imageUrl, setImageUrl] = useState(initialImageUrl);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setTemplate(initialTemplate);
  }, [initialTemplate]);

  useEffect(() => {
    setWeddingTime(initialWeddingTime);
  }, [initialWeddingTime]);

  useEffect(() => {
    setImageUrl(initialImageUrl);
  }, [initialImageUrl]);

  const previewImageUrl = imageUrl.trim() || fallbackImageUrl.trim();
  const usingFallbackImage = !imageUrl.trim() && Boolean(fallbackImageUrl.trim());

  const preview = useMemo(
    () =>
      buildWhatsAppInvitationMessage(
        { ...previewVars, wedding_time: weddingTime },
        template
      ),
    [previewVars, template, weddingTime]
  );

  const previewGuestName = previewVars.guest_name;

  function handleSave() {
    startTransition(async () => {
      const res = await saveWhatsAppInvitationTemplateAction(template, weddingTime, imageUrl);
      if ("error" in res) {
        toast.error(res.error);
        return;
      }
      toast.success("Mensaje de invitación guardado.");
    });
  }

  function handleReset() {
    startTransition(async () => {
      const res = await resetWhatsAppInvitationTemplateAction();
      if ("error" in res) {
        toast.error(res.error);
        return;
      }
      setTemplate(defaultTemplate);
      toast.success("Plantilla restaurada al texto predeterminado.");
    });
  }

  return (
    <section className="rounded-xl border border-neutral-200 bg-white p-5 sm:p-6 space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-neutral-900">
          Mensaje de invitación por WhatsApp
        </h2>
        <p className="text-sm text-neutral-500 mt-1">
          Personaliza el texto, la hora y la imagen que reciben los invitados. La vista previa usa el nombre{" "}
          <span className="font-medium text-neutral-700">{previewGuestName}</span> como ejemplo.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-3">
          <div className="space-y-1.5">
            <label htmlFor="wa_wedding_time" className="text-xs font-medium text-neutral-500 uppercase tracking-wide">
              Hora de la boda
            </label>
            <Input
              id="wa_wedding_time"
              value={weddingTime}
              onChange={(e) => setWeddingTime(e.target.value)}
              placeholder="Ej. 4:00 p. m."
              disabled={isPending}
            />
            <p className="text-[11px] text-neutral-400">
              Se muestra con <code className="text-neutral-600">{`{{wedding_time_line}}`}</code> en la plantilla.
              Si la dejas vacía, se usa la hora de ceremonia de la invitación.
            </p>
          </div>

          <CoverImageUpload
            fieldName="whatsapp_invitation_image_url"
            label="Imagen del mensaje"
            value={imageUrl}
            onChange={setImageUrl}
            disabled={isPending}
            hint={
              usingFallbackImage
                ? "Sin imagen propia: se usará la portada de la invitación en el envío."
                : "Esta imagen se adjunta al mensaje de WhatsApp."
            }
          />

          <label htmlFor="wa_template" className="text-xs font-medium text-neutral-500 uppercase tracking-wide">
            Plantilla
          </label>
          <textarea
            id="wa_template"
            value={template}
            onChange={(e) => setTemplate(e.target.value)}
            rows={18}
            disabled={isPending}
            className="w-full rounded-lg border border-neutral-200 px-3 py-2.5 text-sm font-mono leading-relaxed text-neutral-800 focus:outline-none focus:ring-1 focus:ring-neutral-400 disabled:opacity-60"
            spellCheck={false}
          />
          <div className="rounded-lg bg-neutral-50 border border-neutral-100 px-3 py-2.5">
            <p className="text-[11px] font-medium text-neutral-500 uppercase tracking-wide mb-1.5">
              Variables obligatorias
            </p>
            <ul className="space-y-1 text-xs text-neutral-600">
              {WHATSAPP_REQUIRED_TEMPLATE_VARIABLES.map((v) => (
                <li key={v.key}>
                  <code className="text-neutral-800">{`{{${v.key}}}`}</code>
                  <span className="text-neutral-400"> — {v.description}</span>
                </li>
              ))}
            </ul>
            <p className="text-[11px] font-medium text-neutral-500 uppercase tracking-wide mt-3 mb-1.5">
              Variables opcionales
            </p>
            <ul className="space-y-1 text-xs text-neutral-600">
              {WHATSAPP_OPTIONAL_TEMPLATE_VARIABLES.map((v) => (
                <li key={v.key}>
                  <code className="text-neutral-800">{`{{${v.key}}}`}</code>
                  <span className="text-neutral-400"> — {v.description}</span>
                </li>
              ))}
            </ul>
            <p className="text-[11px] text-neutral-400 mt-2">
              Usa *asteriscos* para negrita en WhatsApp.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleSave}
              disabled={isPending}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-neutral-900 text-white text-sm rounded-lg hover:bg-neutral-700 disabled:opacity-50"
            >
              {isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Guardar mensaje
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={isPending}
              className="inline-flex items-center gap-1.5 px-4 py-2 border border-neutral-200 text-sm rounded-lg text-neutral-600 hover:bg-neutral-50 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restaurar predeterminado
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <p className="text-xs font-medium text-neutral-500 uppercase tracking-wide">
            Vista previa
          </p>
          <div
            className="rounded-2xl border border-neutral-200 overflow-hidden shadow-sm"
            style={{ background: "#e5ddd5" }}
          >
            <div className="px-3 py-2 bg-[#075e54] text-white text-xs font-medium">
              WhatsApp · Vista previa
            </div>
            <div className="p-4 min-h-[320px]">
              <div className="max-w-[92%] space-y-1">
                {previewImageUrl ? (
                  <div className="rounded-lg rounded-tl-none overflow-hidden bg-white shadow-sm">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewImageUrl}
                      alt="Vista previa de la imagen del mensaje"
                      className="w-full max-h-44 object-cover"
                    />
                  </div>
                ) : null}
                <div className="rounded-lg rounded-tl-none bg-white px-3 py-2.5 shadow-sm">
                  <pre className="whitespace-pre-wrap break-words text-[13px] leading-relaxed text-neutral-900 font-sans">
                    {preview}
                  </pre>
                  <p className="text-[10px] text-neutral-400 text-right mt-1">12:00</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
