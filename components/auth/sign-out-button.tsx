"use client";

import { useFormStatus } from "react-dom";
import { LogOut } from "lucide-react";
import { signOutAction } from "@/modules/auth/actions/sign-out";
import { cn } from "@/lib/utils";

type Props = {
  variant?: "hub" | "default";
  label?: string;
  className?: string;
};

function SignOutSubmit({ variant, label }: Pick<Props, "variant" | "label">) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className={cn(
        variant === "hub" && "mem-hub-signout",
        variant === "default" &&
          "inline-flex items-center gap-2 text-sm text-neutral-600 hover:text-neutral-900 transition-colors",
        pending && "opacity-70"
      )}
    >
      <LogOut className={cn("shrink-0", variant === "hub" ? "h-3 w-3" : "h-4 w-4")} aria-hidden />
      {pending ? "Saliendo…" : label}
    </button>
  );
}

export function SignOutButton({
  variant = "default",
  label = "Cerrar sesión",
  className,
}: Props) {
  return (
    <form action={signOutAction} className={className}>
      <SignOutSubmit variant={variant} label={label} />
    </form>
  );
}
