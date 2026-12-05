import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { LanguagePicker } from "@/components/language-picker";
import { getT } from "@/lib/i18n/server";
import { NewPasswordForm } from "./new-password-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Elige tu contraseña nueva") };
}

/**
 * Where the "forgot password" email lands. It sits outside the app on purpose: the person
 * came here to pick a new password, not to browse their collection. The email link already
 * signed them in, which is how Supabase proves they own the address.
 */
export default async function NuevaContrasenaPage() {
  const { email } = await requireUser();
  const t = await getT();
  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center px-5 py-12">
      <div className="absolute right-4 top-4 lg:right-6 lg:top-6">
        <LanguagePicker />
      </div>
      <div className="flex w-full max-w-sm flex-col items-center gap-6">
        <div className="flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- small static logo */}
          <img src="/logo.webp" alt="" width={96} height={96} className="mb-3 h-20 w-20" />
          <h1 className="font-display text-[28px] font-bold tracking-tight">{t("Elige tu contraseña nueva")}</h1>
          {email && <p className="mt-2 text-fg2">{t("Para la cuenta {email}.", { email })}</p>}
        </div>
        <NewPasswordForm />
        <Link href="/" className="text-[16px] text-fg3 hover:text-fg">
          {t("Ahora no, ir a la app")}
        </Link>
      </div>
    </main>
  );
}
