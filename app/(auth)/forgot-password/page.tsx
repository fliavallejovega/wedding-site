"use client";

import { useTransition, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { requestPasswordResetAction } from "@/modules/auth/actions/reset-password";
import { WeddingHeading } from "@/components/ui/wedding-heading";
import { WeddingButton } from "@/components/ui/wedding-button";
import { cn } from "@/lib/utils";

export default function ForgotPasswordPage() {
  const [isPending, startTransition] = useTransition();
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const result = await requestPasswordResetAction(formData);
      if ("error" in result) {
        setError(result.error);
      } else {
        setSent(true);
      }
    });
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-6 bg-white">
      <div className="w-full max-w-sm space-y-8">
        {sent ? (
          <div className="space-y-4 text-center">
            <div className="w-10 h-px mx-auto bg-wedding-gold" />
            <WeddingHeading
              as="h1"
              size="lg"
              font="serif"
              className="text-wedding-warm-black"
            >
              Revisa tu correo
            </WeddingHeading>
            <p className="text-sm text-wedding-brown leading-relaxed">
              Si el correo está registrado, recibirás un enlace para restablecer
              tu contraseña en los próximos minutos.
            </p>
            <div className="pt-2">
              <Link
                href="/login"
                className="text-sm text-wedding-gold hover:underline"
              >
                ← Volver al inicio
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div>
              <WeddingHeading
                as="h1"
                size="lg"
                font="serif"
                className="text-wedding-warm-black"
              >
                Restablecer contraseña
              </WeddingHeading>
              <p className="mt-1.5 text-sm text-wedding-brown">
                Ingresa tu correo y te enviaremos un enlace.
              </p>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              <div className="space-y-2">
                <WeddingHeading
                  as="span"
                  size="label"
                  font="sans"
                  className="block text-wedding-brown"
                >
                  <label htmlFor="email">Correo electrónico</label>
                </WeddingHeading>
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  disabled={isPending}
                  placeholder="tu@correo.com"
                  autoComplete="email"
                  className={cn(
                    "w-full px-4 py-3.5 text-sm outline-none transition-colors duration-200",
                    "bg-wedding-surface border border-wedding-divider text-wedding-warm-black",
                    "placeholder:text-wedding-brown/40 focus:border-wedding-gold",
                    "disabled:opacity-50 disabled:cursor-not-allowed",
                    "font-[family-name:var(--font-geist-sans)]"
                  )}
                />
              </div>

              {error && (
                <div className="px-4 py-3 text-xs border border-red-200 bg-red-50 text-red-700">
                  {error}
                </div>
              )}

              <WeddingButton
                type="submit"
                variant="filled"
                disabled={isPending}
                className="w-full"
              >
                {isPending ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Enviando…
                  </span>
                ) : (
                  "Enviar enlace"
                )}
              </WeddingButton>
            </form>

            <p className="text-center text-xs text-wedding-brown opacity-70">
              <Link href="/login" className="hover:underline">
                ← Volver al inicio
              </Link>
            </p>
          </>
        )}
      </div>
    </main>
  );
}
