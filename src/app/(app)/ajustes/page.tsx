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
import { DeleteAccountForm, InstallApp, RemindersSwitch, ShareSettings } from "./more-forms";

export const metadata: Metadata = { title: "Ajustes y perfil" };

// Prices are a first guess so the screen looks real; nothing can be bought yet.
const PLANS = [
  {
    id: "gratis",
    name: "Gratis",
    price: "0 €",
    note: "para siempre",
    features: [
      `Hasta ${FREE_PLAN_LIMIT} piezas`,
      "Ficha completa y fotos",
      "Composiciones y lista de deseos",
      "Exportar a CSV",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    price: "3 €/mes",
    note: "o 29 € al año",
    features: [
      "Piezas ilimitadas",
      "Valor de mercado y su evolución",
      "Informe para el seguro con tu marca",
      "Recordatorios de mantenimiento",
    ],
  },
  {
    id: "profesional",
    name: "Profesional / Club",
    price: "A medida",
    note: "tiendas, restauradores y clubes",
    features: [
      "Varias personas en una colección",
      "Permisos: ver, editar, administrar",
      "Stock y fichas de venta",
      "Préstamos entre socios",
    ],
  },
];

export default async function AjustesPage({ searchParams }: PageProps<"/ajustes">) {
  const { recuperar } = await searchParams;
  const { supabase, email, name, isDemo } = await requireUser();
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
      <h1 className="font-display text-[34px] font-bold tracking-tight">Ajustes y perfil</h1>

      <Card className="p-5">
        <h2 className="text-[19px] font-semibold">Perfil</h2>
        <p className="mt-1 text-[17px] text-fg3">
          {isDemo ? (
            "Estás probando la demo, sin cuenta. Lo que cambies se borra al salir."
          ) : (
            <>
              Entras con <span className="text-fg2">{email}</span>.
            </>
          )}
        </p>
        <div className="mt-4">
          <NameForm name={name} />
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-[19px] font-semibold">Apariencia</h2>
        <h3 className="mt-4 text-[17px] font-medium text-fg2">Tamaño de letra</h3>
        <p className="mb-3 text-[16px] text-fg3">
          Se cambia al momento en toda la app y se recuerda en este dispositivo.
        </p>
        <TextSizePicker initial={textSize} />
        <h3 className="mt-6 text-[17px] font-medium text-fg2">Colores</h3>
        <ThemeToggle initial={theme} withLabel className={`${btn.secondary} mt-2`} />
      </Card>

      <Card className="p-5">
        <h2 className="text-[19px] font-semibold">Instalar en el móvil</h2>
        <p className="mb-3 mt-1 text-[17px] text-fg3">
          Railodex se queda como una app más, con su icono en la pantalla de inicio. No hace falta descargar nada de la
          tienda.
        </p>
        <InstallApp />
      </Card>

      {/* A demo account has no email or password, and sharing it makes no sense. */}
      {!isDemo && (
        <>
          <Card id="compartir" className="scroll-mt-24 p-5">
            <h2 className="text-[19px] font-semibold">Enseñar tu colección</h2>
            <p className="mb-3 mt-1 text-[17px] text-fg3">
              Un enlace para pasarlo al club o a la familia. Quien lo tenga verá tus piezas y sus fotos, pero no podrá
              cambiar nada. No se ve dónde las guardas, tus notas ni lo que pagaste.
            </p>
            <ShareSettings
              url={share ? `${origin}/ver/${share.token}` : null}
              showValues={share?.show_values ?? false}
            />
          </Card>

          <Card className="p-5">
            <h2 className="text-[19px] font-semibold">Avisos</h2>
            <p className="mb-3 mt-1 text-[17px] text-fg3">
              En Inicio te avisamos de los préstamos que se pasan de fecha, las preventas que llegan pronto y las
              locomotoras que llevan más de un año sin revisar.
            </p>
            <RemindersSwitch on={settings?.email_reminders ?? false} available={emailReady} />
            {!emailReady && (
              <p className="mt-2 text-[16px] text-fg3">
                El resumen por email estará disponible cuando Railodex esté publicada en internet.
              </p>
            )}
          </Card>

          <Card id="contrasena" className={`scroll-mt-24 p-5 ${recuperar ? "border-amb" : ""}`}>
            <h2 className="text-[19px] font-semibold">Contraseña</h2>
            {recuperar && (
              <p role="status" className="mt-2 text-ambtx">
                Has entrado con el enlace del email. Elige ahora tu contraseña nueva.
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
          <h2 className="text-[20px] font-semibold">Tu plan</h2>
          <span className="font-mono text-[16px] text-fg3">
            Gratis · {used}/{FREE_PLAN_LIMIT} piezas
          </span>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {PLANS.map((p) => {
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
                  {current ? "Plan actual" : "Próximamente"}
                </button>
              </Card>
            );
          })}
        </div>
      </section>

      <Card className="p-5">
        <h2 className="text-[19px] font-semibold">Tus datos</h2>
        <p className="mt-1 text-[17px] text-fg3">Puedes llevártelos cuando quieras.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <a href="/importar/csv" download className={btn.secondary}>
            <FileSpreadsheet className="h-5 w-5" /> Descargar CSV
          </a>
          <a href="/importar/copia" download className={btn.secondary}>
            <DatabaseBackup className="h-5 w-5" /> Copia de seguridad
          </a>
        </div>
      </Card>

      {!isDemo && (
        <Card className="border-red/30 p-5">
          <h2 className="text-[19px] font-semibold">Borrar la cuenta</h2>
          <p className="mb-3 mt-1 text-[17px] text-fg3">Si dejas de usar Railodex, puedes borrar todos tus datos.</p>
          <DeleteAccountForm />
        </Card>
      )}

      <form action={signOut}>
        <button className={btn.ghost}>
          <LogOut className="h-5 w-5" /> {isDemo ? "Salir de la demo" : "Cerrar sesión"}
        </button>
      </form>
    </div>
  );
}
