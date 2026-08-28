import Image from "next/image";
import { LoginForm } from "@/modules/auth/components/login-form";
import { WeddingHeading } from "@/components/ui/wedding-heading";
import { cormorantAuth } from "@/lib/fonts/invitation-fonts";
import { cn } from "@/lib/utils";

export const metadata = { title: "Accede a tu Invitación" };

const LOGIN_LOGO_IMAGE = "/images/login-monogram-bd.png";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string }>;
}) {
  const { redirectTo } = await searchParams;

  return (
    <main className="min-h-screen flex flex-col lg:flex-row font-[family-name:var(--font-geist-sans)]">
      <div
        className={cn(
          "hidden lg:flex lg:w-[52%] flex-col justify-between px-16 py-14 bg-wedding-champagne",
          cormorantAuth.variable
        )}
      >
        <WeddingHeading as="p" size="label" font="serif" className="text-wedding-brown">
          Invitación Privada
        </WeddingHeading>

        <div className="flex flex-1 flex-col items-center justify-center py-8">
          <Image
            src={LOGIN_LOGO_IMAGE}
            alt="Monograma B & D"
            width={320}
            height={320}
            priority
            className="h-auto w-full max-w-[min(100%,12rem)]"
          />
        </div>

        <div className="flex items-center gap-3">
          <WeddingHeading as="span" size="label" font="sans" className="text-wedding-divider">
            Con amor
          </WeddingHeading>
          <span className="text-wedding-gold">✦</span>
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-6 py-16 lg:py-0 bg-white">
        <div className="lg:hidden mb-8 flex flex-col items-center text-center">
          <Image
            src={LOGIN_LOGO_IMAGE}
            alt="Monograma B & D"
            width={320}
            height={320}
            priority
            className="mb-6 h-auto w-full max-w-[8rem]"
          />
          <h1 className="text-4xl leading-tight font-light text-wedding-warm-black">
            Estás invitado.
          </h1>
          <p className="mt-3 text-sm text-wedding-brown">Ingresa tu nombre abajo para continuar</p>
        </div>

        <div className="w-full max-w-sm">
          <LoginForm redirectTo={redirectTo} />
        </div>
      </div>
    </main>
  );
}
