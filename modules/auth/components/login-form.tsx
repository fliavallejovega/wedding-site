"use client";

import { useTransition, useState } from "react";
import { loginAction } from "@/modules/auth/actions/login";
import { WeddingHeading } from "@/components/ui/wedding-heading";
import { WeddingButton } from "@/components/ui/wedding-button";
import { cn } from "@/lib/utils";

type LoginMode = "guest" | "admin";

export function LoginForm({ redirectTo }: { redirectTo?: string }) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<LoginMode>("guest");

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const formData = new FormData(e.currentTarget);
    formData.set("loginMode", mode);

    startTransition(async () => {
      const result = await loginAction(formData);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      window.location.assign(result.redirectTo);
    });
  }

  return (
    <div className="space-y-8">
      <div className="hidden lg:block">
        <WeddingHeading
          as="h2"
          size="lg"
          font="serif"
          className="text-wedding-warm-black"
        >
          {mode === "guest" ? "Accede a tu invitación" : "Acceso organizadores"}
        </WeddingHeading>
        <p className="mt-1.5 text-sm text-wedding-brown">
          {mode === "guest"
            ? "Ingresa con el nombre que aparece en tu invitación."
            : "Ingresa con tu correo y contraseña de administrador."}
        </p>
      </div>

      <div
        className="grid grid-cols-2 gap-1 rounded-full border border-wedding-divider p-1 bg-wedding-surface touch-manipulation"
        role="group"
        aria-label="Tipo de acceso"
      >
        <button
          type="button"
          onClick={() => {
            setMode("guest");
            setError(null);
          }}
          aria-pressed={mode === "guest"}
          className={cn(
            "rounded-full h-11 min-w-[44px] px-3 text-xs tracking-wide transition-colors touch-manipulation",
            mode === "guest"
              ? "bg-wedding-warm-black text-white"
              : "text-wedding-brown hover:text-wedding-warm-black"
          )}
        >
          Invitado
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("admin");
            setError(null);
          }}
          aria-pressed={mode === "admin"}
          className={cn(
            "rounded-full h-11 min-w-[44px] px-3 text-xs tracking-wide transition-colors touch-manipulation",
            mode === "admin"
              ? "bg-wedding-warm-black text-white"
              : "text-wedding-brown hover:text-wedding-warm-black"
          )}
        >
          Organizador
        </button>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {redirectTo ? <input type="hidden" name="redirectTo" value={redirectTo} /> : null}
        {mode === "guest" ? (
          <InputField
            id="name"
            name="name"
            type="text"
            label="Nombre completo"
            placeholder="Como aparece en tu invitación"
            autoComplete="name"
            disabled={isPending}
          />
        ) : (
          <>
            <InputField
              id="email"
              name="email"
              type="email"
              label="Correo"
              placeholder="tu@correo.com"
              autoComplete="email"
              disabled={isPending}
            />
            <InputField
              id="password"
              name="password"
              type="password"
              label="Contraseña"
              placeholder="••••••••"
              autoComplete="current-password"
              disabled={isPending}
            />
          </>
        )}

        {error && (
          <div className="px-4 py-3 text-xs leading-relaxed border border-red-200 bg-red-50 text-red-700">
            {error}
          </div>
        )}

        <WeddingButton
          type="submit"
          variant="filled"
          effects={false}
          disabled={isPending}
          className="w-full min-h-11 !py-3 !tracking-wide !text-xs"
        >
          {isPending ? (
            <span className="flex items-center justify-center gap-2">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />
              Ingresando…
            </span>
          ) : (
            "Ingresar"
          )}
        </WeddingButton>
      </form>

      <p className="text-center text-xs leading-relaxed text-wedding-brown opacity-70">
        ¿No tienes acceso?{" "}
        <span className="text-wedding-brown opacity-90">Contacta a los novios.</span>
      </p>
    </div>
  );
}

interface InputFieldProps {
  id: string;
  name: string;
  type: string;
  label: string;
  placeholder: string;
  autoComplete: string;
  disabled: boolean;
}

function InputField({ id, name, type, label, placeholder, autoComplete, disabled }: InputFieldProps) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-[10px] font-medium uppercase tracking-[0.5em] text-wedding-brown">
        {label}
      </label>

      <input
        id={id}
        name={name}
        type={type}
        autoComplete={autoComplete}
        required
        disabled={disabled}
        placeholder={placeholder}
        className={cn(
          "w-full min-h-11 px-4 py-3 text-sm outline-none transition-colors duration-200 touch-manipulation",
          "bg-wedding-surface border border-wedding-divider text-wedding-warm-black",
          "placeholder:text-wedding-brown/40",
          "focus:border-wedding-gold",
          "disabled:opacity-50 disabled:cursor-not-allowed",
          "font-[family-name:var(--font-geist-sans)]"
        )}
      />
    </div>
  );
}
