import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Check, DatabaseBackup, FileSpreadsheet, LogOut } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { FREE_PLAN_LIMIT } from "@/lib/catalog";
import { signOut } from "@/app/actions";
import { ThemeToggle } from "@/components/theme-toggle";
import { TextSizePicker } from "@/components/text-size-picker";
import { readTextSize } from "@/lib/text-size";
import { Card, btn } from "@/components/ui";
import { siteOrigin } from "@/lib/site";
import { NameForm, PasswordForm } from "./forms";
import { DeleteAccountForm, InstallApp, PricesSwitch, RemindersSwitch, ShareSettings } from "./more-forms";
import { pricesShown } from "@/lib/prices";
import { LanguagePicker } from "@/components/language-picker";
import { getT } from "@/lib/i18n/server";
import type { T } from "@/lib/i18n/translate";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Ajustes y perfil") };
}

// Prices are a first guess so the screen looks real; nothing can be bought yet.
const plans = (t: T) => [
  {
    id: "gratis",
    name: t("Gratis"),
    price: t("0 €"),
    note: t("para siempre"),
    features: [
      t("Hasta {n} artículos", { n: FREE_PLAN_LIMIT }),
      t("Ficha completa y fotos"),
      t("Composiciones y lista de deseos"),
      t("Exportar a CSV"),
    ],
  },
  {
    id: "pro",
    name: t("Pro"),
    price: t("3 €/mes"),
    note: t("o 29 € al año"),
    features: [
      t("Artículos ilimitados"),
      t("Valor de mercado y su evolución"),
      t("Informe para el seguro con tu marca"),
      t("Recordatorios de mantenimiento"),
    ],
  },
  {
    id: "profesional",
    name: t("Profesional / Club"),
    price: t("A medida"),
    note: t("tiendas, restauradores y clubes"),
    features: [
      t("Varias personas en una colección"),
      t("Permisos: ver, editar, administrar"),
      t("Stock y fichas de venta"),
      t("Préstamos entre socios"),
    ],
  },
];

export default async function AjustesPage({ searchParams }: PageProps<"/ajustes">) {
  const { recuperar } = await searchParams;
  const { supabase, email, name, isDemo } = await requireUser();
  const t = await getT();
  const [{ count }, { data: share }, { data: settings }, origin] = await Promise.all([
    supabase.from("items").select("id", { count: "exact", head: true }),
    supabase.from("shares").select("token, show_values").maybeSingle(),
    supabase.from("user_settings").select("email_reminders").maybeSingle(),
    siteOrigin(),
  ]);
  // Emails need a sending service and a daily job, which only exist once the app is online.
  const emailReady = Boolean(process.env.RESEND_API_KEY && process.env.SUPABASE_SECRET_KEY);
  const jar = await cookies();
  const theme = jar.get("theme")?.value === "claro" ? "claro" : "oscuro";
  const textSize = readTextSize(jar.get("text")?.value);
  const used = count ?? 0;

  return (
    <div className="flex max-w-4xl flex-col gap-5">
      <h1 className="font-display text-[34px] font-bold tracking-tight">{t("Ajustes y perfil")}</h1>

      <Card className="p-5">
        <h2 className="text-[19px] font-semibold">{t("Perfil")}</h2>
        <p className="mt-1 text-[17px] text-fg3">
          {isDemo
            ? t("Estás probando la demo, sin cuenta. Lo que cambies se borra al salir.")
            : t("Entras con {email}.", { email })}
        </p>
        <div className="mt-4">
          <NameForm name={name} />
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-[19px] font-semibold">{t("Apariencia")}</h2>
        <h3 className="mt-4 text-[17px] font-medium text-fg2">{t("Tamaño de letra")}</h3>
        <p className="mb-3 text-[16px] text-fg3">
          {t("Se cambia al momento en toda la app y se recuerda en este dispositivo.")}
        </p>
        <TextSizePicker initial={textSize} />
        <h3 className="mt-6 text-[17px] font-medium text-fg2">{t("Idioma")}</h3>
        <div className="mt-2 flex">
          <LanguagePicker />
        </div>
        <h3 className="mt-6 text-[17px] font-medium text-fg2">{t("Colores")}</h3>
        <ThemeToggle initial={theme} withLabel className={`${btn.secondary} mt-2`} />
      </Card>

      <Card id="precios" className="scroll-mt-24 p-5">
        <h2 className="text-[19px] font-semibold">{t("Precios")}</h2>
        <p className="mb-3 mt-1 text-[17px] text-fg3">
          {t(
            "Si lo activas, verás lo que pagaste, lo que vale tu colección, lo gastado en mantenimiento y las estadísticas. Solo se cambia en este dispositivo.",
          )}
        </p>
        <PricesSwitch on={await pricesShown()} />
      </Card>

      <Card className="p-5">
        <h2 className="text-[19px] font-semibold">{t("Instalar en el móvil")}</h2>
        <p className="mb-3 mt-1 text-[17px] text-fg3">
          {t(
            "Railodex se queda como una app más, con su icono en la pantalla de inicio. No hace falta descargar nada de la tienda.",
          )}
        </p>
        <InstallApp />
      </Card>

      {/* A demo account has no email or password, and sharing it makes no sense. */}
      {!isDemo && (
        <>
          <Card id="compartir" className="scroll-mt-24 p-5">
            <h2 className="text-[19px] font-semibold">{t("Enseñar tu colección")}</h2>
            <p className="mb-3 mt-1 text-[17px] text-fg3">
              {t(
                "Un enlace para pasarlo al club o a la familia. Quien lo tenga verá tus artículos y sus fotos, pero no podrá cambiar nada. No se ve dónde los guardas, tus notas ni lo que pagaste.",
              )}
            </p>
            <ShareSettings
              url={share ? `${origin}/ver/${share.token}` : null}
              showValues={share?.show_values ?? false}
            />
          </Card>

          <Card className="p-5">
            <h2 className="text-[19px] font-semibold">{t("Avisos")}</h2>
            <p className="mb-3 mt-1 text-[17px] text-fg3">
              {t(
                "En Inicio te avisamos de los préstamos que se pasan de fecha, las preventas que llegan pronto y las locomotoras que llevan más de un año sin revisar.",
              )}
            </p>
            <RemindersSwitch on={settings?.email_reminders ?? false} available={emailReady} />
            {!emailReady && (
              <p className="mt-2 text-[16px] text-fg3">
                {t("El resumen por email estará disponible cuando Railodex esté publicada en internet.")}
              </p>
            )}
          </Card>

          <Card id="contrasena" className={`scroll-mt-24 p-5 ${recuperar ? "border-amb" : ""}`}>
            <h2 className="text-[19px] font-semibold">{t("Contraseña")}</h2>
            {recuperar && (
              <p role="status" className="mt-2 text-ambtx">
                {t("Has entrado con el enlace del email. Elige ahora tu contraseña nueva.")}
              </p>
            )}
            <div className="mt-4">
              <PasswordForm />
            </div>
          </Card>
        </>
      )}

      <section id="planes" className="flex scroll-mt-24 flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[20px] font-semibold">{t("Tu plan")}</h2>
          <span className="font-mono text-[16px] text-fg3">
            {t("Gratis · {used}/{limit} artículos", { used, limit: FREE_PLAN_LIMIT })}
          </span>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {plans(t).map((p) => {
            const current = p.id === "gratis";
            return (
              <Card key={p.id} className={`flex flex-col p-5 ${p.id === "pro" ? "border-amb/60" : ""}`}>
                <p className="font-semibold">{p.name}</p>
                <p className="mt-2 font-display text-[28px] font-bold">{p.price}</p>
                <p className="text-[16px] text-fg3">{p.note}</p>
                <ul className="mt-4 flex flex-1 flex-col gap-2 text-[17px]">
                  {p.features.map((f) => (
                    <li key={f} className="flex gap-2">
                      <Check className="mt-0.5 h-4 w-4 flex-none text-grn" /> {f}
                    </li>
                  ))}
                </ul>
                <button disabled className={`${current ? btn.secondary : btn.primary} mt-5 w-full`}>
                  {current ? t("Plan actual") : t("Próximamente")}
                </button>
              </Card>
            );
          })}
        </div>
      </section>

      <Card className="p-5">
        <h2 className="text-[19px] font-semibold">{t("Tus datos")}</h2>
        <p className="mt-1 text-[17px] text-fg3">{t("Puedes llevártelos cuando quieras.")}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <a href="/importar/csv" download className={btn.secondary}>
            <FileSpreadsheet className="h-5 w-5" /> {t("Descargar CSV")}
          </a>
          <a href="/importar/copia" download className={btn.secondary}>
            <DatabaseBackup className="h-5 w-5" /> {t("Copia de seguridad")}
          </a>
        </div>
      </Card>

      {!isDemo && (
        <Card className="border-red/30 p-5">
          <h2 className="text-[19px] font-semibold">{t("Borrar la cuenta")}</h2>
          <p className="mb-3 mt-1 text-[17px] text-fg3">
            {t("Si dejas de usar Railodex, puedes borrar todos tus datos.")}
          </p>
          <DeleteAccountForm />
        </Card>
      )}

      <form action={signOut}>
        <button className={btn.ghost}>
          <LogOut className="h-5 w-5" /> {isDemo ? t("Salir de la demo") : t("Cerrar sesión")}
        </button>
      </form>
    </div>
  );
}
