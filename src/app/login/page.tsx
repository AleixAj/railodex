import type { Metadata } from "next";
import { safeNext } from "@/lib/redirects";
import { LoginForm } from "./login-form";
import { LoginMosaic, MosaicCredit } from "@/components/login-mosaic";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error, confirmado, next, borrada } = await searchParams;
  const notice = error ? "El enlace no es válido o ha caducado. Vuelve a intentarlo." : undefined;
  const info = borrada
    ? "Tu cuenta y todos tus datos se han borrado. Gracias por haber usado Railodex."
    : confirmado
      ? "Email confirmado. Ya puedes entrar con tu email y contraseña."
      : undefined;

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      {/* On phones the photos sit on top as a banner; from lg they fill the left half. */}
      <section className="relative flex min-h-[46dvh] flex-col justify-end overflow-hidden bg-bg px-5 pb-6 pt-24 lg:min-h-0 lg:p-12">
        <LoginMosaic />
        <div className="absolute inset-0 bg-gradient-to-t from-bg from-15% via-bg/60 via-45% to-bg/0" aria-hidden />
        <div
          className="absolute inset-y-0 right-0 hidden w-24 bg-gradient-to-l from-bg to-transparent lg:block"
          aria-hidden
        />
        <div className="relative max-w-lg">
          <p className="mb-2 font-mono text-[15px] tracking-[0.08em] text-fg3 lg:mb-3">RAILODEX · TU COLECCIÓN</p>
          <h1 className="font-display text-4xl font-bold leading-[1.02] tracking-tight lg:text-5xl">
            Cada locomotora, en su sitio.
          </h1>
          <p className="mt-4 hidden text-lg text-fg2 sm:block">
            Cataloga tus locomotoras, coches y vagones con todo detalle: referencia, rodaje, decoder, compra y
            mantenimiento.
          </p>
          <p className="mt-3 lg:mt-6">
            <MosaicCredit />
          </p>
        </div>
      </section>

      <section className="flex flex-col items-center justify-center gap-8 px-5 pb-12 pt-6 lg:py-12">
        <div className="flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- small static logo */}
          <img src="/logo.png" alt="" width={128} height={128} className="mb-4 h-32 w-32" />
          <span className="font-display text-4xl font-bold tracking-tight">Railodex</span>
          <p className="mt-2 text-fg2">Entra o crea tu cuenta gratis.</p>
        </div>
        <LoginForm notice={notice} info={info} next={safeNext(next)} />
      </section>
    </div>
  );
}
