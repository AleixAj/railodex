import type { Metadata } from "next";
import { safeNext } from "@/lib/redirects";
import { LoginForm } from "./login-form";
import { LoginMosaic, MosaicCredit } from "@/components/login-mosaic";
import { LanguagePicker } from "@/components/language-picker";
import { getT } from "@/lib/i18n/server";
import { ClearOfflineCopies } from "@/components/offline";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Entrar") };
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error, confirmado, next, borrada } = await searchParams;
  const t = await getT();
  const notice = error ? t("El enlace no es válido o ha caducado. Vuelve a intentarlo.") : undefined;
  const info = borrada
    ? t("Tu cuenta y todos tus datos se han borrado. Gracias por haber usado Railodex.")
    : confirmado
      ? t("Email confirmado. Ya puedes entrar con tu email y contraseña.")
      : undefined;

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <ClearOfflineCopies />
      {/* On phones the photos sit on top as a banner; from lg they fill the left half. */}
      <section className="relative flex min-h-[36dvh] flex-col justify-end overflow-hidden bg-bg px-5 pb-5 pt-16 lg:min-h-0 lg:p-12">
        <LoginMosaic />
        <div className="absolute inset-0 bg-gradient-to-t from-bg from-15% via-bg/60 via-45% to-bg/0" aria-hidden />
        <div
          className="absolute inset-y-0 right-0 hidden w-24 bg-gradient-to-l from-bg to-transparent lg:block"
          aria-hidden
        />
        <div className="relative max-w-lg">
          <p className="mb-1.5 font-mono text-[13px] tracking-[0.08em] text-fg3 lg:mb-3 lg:text-[15px]">
            RAILODEX · {t("TU COLECCIÓN")}
          </p>
          <h1 className="font-display text-[28px] font-bold leading-[1.05] tracking-tight text-balance sm:text-4xl lg:text-5xl">
            {t("Cada locomotora, en su sitio.")}
          </h1>
          <p className="mt-4 hidden text-lg text-fg2 sm:block">
            {t(
              "Cataloga tus locomotoras, coches y vagones con todo detalle: referencia, rodaje, decoder, compra y mantenimiento.",
            )}
          </p>
          <p className="mt-2 lg:mt-6">
            <MosaicCredit />
          </p>
        </div>
      </section>

      <section className="relative flex flex-col items-center justify-center gap-6 px-5 pb-10 pt-4 lg:gap-8 lg:py-12">
        <div className="absolute right-4 top-4 lg:right-6 lg:top-6">
          <LanguagePicker />
        </div>
        <div className="flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- small static logo */}
          <img src="/logo.webp" alt="" width={128} height={128} className="mb-2 h-16 w-16 lg:mb-4 lg:h-32 lg:w-32" />
          <span className="font-display text-3xl font-bold tracking-tight lg:text-4xl">Railodex</span>
          <p className="mt-1 text-fg2 lg:mt-2">{t("Entra o crea tu cuenta gratis.")}</p>
        </div>
        <LoginForm notice={notice} info={info} next={safeNext(next)} />
      </section>
    </div>
  );
}
