"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, Plus, Search } from "lucide-react";
import { Sidebar } from "./sidebar";
import { signOut } from "@/app/actions";
import { ThemeToggle } from "@/components/theme-toggle";
import { DemoProvider } from "@/components/demo-context";
import { PricesProvider } from "@/components/prices-context";
import { LanguagePicker } from "@/components/language-picker";
import { useT } from "@/lib/i18n/client";

export function AppShell({
  children,
  count,
  theme,
  userLabel,
  isDemo = false,
  showPrices = false,
}: {
  children: React.ReactNode;
  count: number;
  theme: "oscuro" | "claro";
  userLabel: string;
  isDemo?: boolean;
  showPrices?: boolean;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  // On phones the floating button covered the wizard's Next button.
  const pathname = usePathname();
  const inWizard = pathname === "/anadir" || pathname.endsWith("/editar");

  return (
    <div className="flex min-h-dvh">
      <Sidebar count={count} showPrices={showPrices} open={open} onClose={() => setOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b border-ln bg-bg/90 backdrop-blur print:hidden">
          <div className="flex h-[72px] items-center gap-3 px-4 lg:px-8">
            <button
              onClick={() => setOpen(true)}
              className="press flex h-12 flex-none items-center gap-2 rounded-xl border border-ln2 bg-s1 px-3 text-[17px] font-medium text-fg lg:hidden"
              aria-label={t("Abrir menú")}
            >
              <Menu className="h-6 w-6" />
              <span className="hidden sm:inline">{t("Menú")}</span>
            </button>

            <form action="/coleccion" className="relative ml-auto w-full max-w-[420px]" role="search">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-fg3" />
              <input
                name="q"
                placeholder={t("Buscar artículos, referencias, matrículas…")}
                aria-label={t("Buscar en la colección")}
                className="h-12 w-full rounded-xl border border-ln2 bg-s1 pl-11 pr-3 text-[17px] transition-[border-color,box-shadow] duration-200 placeholder:text-fg3 hover:border-fg3 focus:border-amb focus:shadow-[0_0_0_4px_var(--amb2)] focus:outline-none"
              />
            </form>

            <LanguagePicker />

            <ThemeToggle
              initial={theme}
              className="press flex h-12 w-12 flex-none items-center justify-center rounded-xl border border-ln2 bg-s1 text-fg2 hover:border-fg3 hover:text-fg"
            />

            <Link
              href="/anadir"
              className="press hidden h-12 flex-none items-center gap-2 rounded-xl bg-amb px-5 text-[17px] font-semibold text-[#1a1714] shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_2px_6px_-2px_rgba(232,112,26,0.5)] hover:brightness-110 sm:inline-flex"
            >
              <Plus className="h-5 w-5" strokeWidth={2.25} /> {t("Añadir artículo")}
            </Link>

            <form action={signOut}>
              <button
                className="press flex h-12 flex-none items-center gap-2 rounded-xl px-3 text-[17px] text-fg2 hover:bg-s2 hover:text-fg"
                title={isDemo ? t("Salir de la demo") : t("Cerrar sesión ({user})", { user: userLabel })}
                aria-label={isDemo ? t("Salir de la demo") : t("Cerrar sesión")}
              >
                <LogOut className="h-5 w-5" />
                <span className="hidden xl:inline">{t("Salir")}</span>
              </button>
            </form>
          </div>
          <div className="rail-rule" aria-hidden />
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 lg:px-8 lg:py-8 print:max-w-none print:p-0">
          {isDemo && (
            <form
              action={signOut}
              className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-amb/40 bg-amb2 px-4 py-2.5 text-[16px] lg:mb-6 print:hidden"
            >
              <p className="text-fg">
                <strong>{t("Estás probando la demo.")}</strong> {t("Toca lo que quieras: todo se borra al salir.")}
              </p>
              <button className="font-semibold text-ambtx underline-offset-4 hover:underline">
                {t("Salir y crear mi cuenta")}
              </button>
            </form>
          )}
          <DemoProvider value={isDemo}>
            <PricesProvider value={showPrices}>{children}</PricesProvider>
          </DemoProvider>
        </main>
      </div>

      {!inWizard && (
        <Link
          href="/anadir"
          className="press fixed bottom-5 right-5 z-20 flex h-16 w-16 items-center justify-center rounded-full bg-amb text-[#1a1714] shadow-[0_10px_24px_-8px_rgba(0,0,0,0.6)] sm:hidden print:hidden"
          aria-label={t("Añadir artículo")}
        >
          <Plus className="h-7 w-7" strokeWidth={2.25} />
        </Link>
      )}
    </div>
  );
}
