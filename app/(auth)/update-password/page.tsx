"use client";

import { useTransition, useState } from "react";
import { Loader2 } from "lucide-react";
import { updatePasswordAction } from "@/modules/auth/actions/reset-password";
import { WeddingHeading } from "@/components/ui/wedding-heading";
import { WeddingButton } from "@/components/ui/wedding-button";
import { cn } from "@/lib/utils";

export default function UpdatePasswordPage() {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const result = await updatePasswordAction(formData);
      if (result && "error" in result) {
        setError(result.error);
      }
    });
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-6 bg-white">
      <div className="w-full max-w-sm space-y-8">
        <div>
          <WeddingHeading
            as="h1"
            size="lg"
            font="serif"
            className="text-wedding-warm-black"
          >
            Nueva contraseña
          </WeddingHeading>
          <p className="mt-1.5 text-sm text-wedding-brown">
            Elige una contraseña de al menos 8 caracteres.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <Field
            id="password"
            name="password"
            type="password"
            label="Nueva contraseña"
            placeholder="••••••••"
            disabled={isPending}
          />
          <Field
            id="confirm"
            name="confirm"
            type="password"
            label="Confirmar contraseña"
            placeholder="••••••••"
            disabled={isPending}
          />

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
                Guardando…
              </span>
            ) : (
              "Guardar contraseña"
            )}
          </WeddingButton>
        </form>
      </div>
    </main>
  );
}

function Field({
  id,
  name,
  type,
  label,
  placeholder,
  disabled,
}: {
  id: string;
  name: string;
  type: string;
  label: string;
  placeholder: string;
  disabled: boolean;
}) {
  return (
    <div className="space-y-2">
      <WeddingHeading
        as="span"
        size="label"
        font="sans"
        className="block text-wedding-brown"
      >
        <label htmlFor={id}>{label}</label>
      </WeddingHeading>
      <input
        id={id}
        name={name}
        type={type}
        required
        disabled={disabled}
        placeholder={placeholder}
        className={cn(
          "w-full px-4 py-3.5 text-sm outline-none transition-colors duration-200",
          "bg-wedding-surface border border-wedding-divider text-wedding-warm-black",
          "placeholder:text-wedding-brown/40 focus:border-wedding-gold",
          "disabled:opacity-50 disabled:cursor-not-allowed",
          "font-[family-name:var(--font-geist-sans)]"
        )}
      />
    </div>
  );
}
