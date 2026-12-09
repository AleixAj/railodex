"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  BarChart3,
  Cpu,
  Gem,
  Heart,
  Home,
  Library,
  MapPin,
  Settings,
  Trash2,
  TrainTrack,
  Warehouse,
  Wrench,
  X,
} from "lucide-react";
import { FREE_PLAN_LIMIT } from "@/lib/catalog";
import { useT } from "@/lib/i18n/client";
import { msg } from "@/lib/i18n/translate";

const MAIN = [
  { href: "/", label: msg("Inicio"), icon: Home },
  { href: "/coleccion", label: msg("Colección"), icon: Library, count: true },
  { href: "/composiciones", label: msg("Composiciones"), icon: TrainTrack },
  { href: "/deseos", label: msg("Reservas de compra"), icon: Heart },
  { href: "/mantenimiento", label: msg("Mantenimiento"), icon: Wrench },
  { href: "/ubicaciones", label: msg("Ubicaciones"), icon: MapPin },
  { href: "/almacen", label: msg("Almacén 3D"), icon: Warehouse, pro: true },
  { href: "/digital", label: msg("Digital"), icon: Cpu },
  { href: "/estadisticas", label: msg("Estadísticas"), icon: BarChart3 },
];
const FOOT = [
  { href: "/importar", label: msg("Importar / exportar"), icon: ArrowLeftRight },
  { href: "/ajustes", label: msg("Ajustes y perfil"), icon: Settings },
  { href: "/papelera", label: msg("Papelera"), icon: Trash2 },
];

export function Sidebar({
  count,
  showPrices,
  open,
  onClose,
}: {
  count: number;
  showPrices: boolean;
  open: boolean;
  onClose: () => void;
}) {
  const t = useT();
  const pathname = usePathname();
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const pct = Math.min(100, Math.round((count / FREE_PLAN_LIMIT) * 100));

  const link = (item: (typeof MAIN)[number]) => {
    const Icon = item.icon;
    const active = isActive(item.href);
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onClose}
        aria-current={active ? "page" : undefined}
        className={`press relative flex min-h-12 items-center gap-3 rounded-xl px-3 text-[18px] ${
          active
            ? "bg-s2 font-semibold text-fg shadow-[inset_0_0_0_1px_var(--ln)]"
            : "text-fg2 hover:bg-s2/60 hover:text-fg"
        }`}
      >
        <Icon className={`h-5 w-5 flex-none ${active ? "text-ambtx" : ""}`} strokeWidth={1.75} />
        <span className="flex-1">{t(item.label)}</span>
        {"count" in item && item.count && (
          <span className="rounded-md bg-s2 px-1.5 font-mono text-[15px] text-fg2">{count}</span>
        )}
        {"pro" in item && item.pro && (
          <span className="rounded-md border border-amb/50 bg-amb2 px-1.5 font-mono text-[13px] font-semibold text-ambtx">
            PRO
          </span>
        )}
        <PendingTrack />
      </Link>
    );
  };

  return (
    <>
      <div
        className={`fixed inset-0 z-30 bg-black/50 transition-opacity duration-300 lg:hidden ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
        onClick={onClose}
        aria-hidden
      />
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[280px] flex-col print:hidden border-r border-ln bg-bg transition-transform duration-300 ease-[var(--ease-drawer)] lg:sticky lg:top-0 lg:h-screen-z lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-[72px] items-center gap-3 border-b border-ln px-5">
          <Link
            href="/"
            onClick={onClose}
            className="flex items-center gap-3 rounded-xl"
            aria-label={t("Railodex, ir al inicio")}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- small static logo */}
            <img src="/logo.webp" alt="" width={40} height={40} className="h-10 w-10" />
            <span className="font-display text-[24px] font-bold tracking-tight">Railodex</span>
          </Link>
          <button
            onClick={onClose}
            className="press ml-auto flex h-12 w-12 items-center justify-center rounded-xl text-fg2 hover:bg-s2 lg:hidden"
            aria-label={t("Cerrar menú")}
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-3" aria-label={t("Principal")}>
          {/* Statistics are all money, so they only show up once prices are turned on. */}
          {MAIN.filter((m) => showPrices || m.href !== "/estadisticas").map(link)}
        </nav>

        <div className="mx-3 mb-3 rounded-xl border border-ln bg-s1 p-3">
          <div className="mb-2 flex items-center justify-between text-[16px]">
            <span className="text-fg2">{t("Plan Gratis")}</span>
            <span className="font-mono text-fg3">
              {count}/{FREE_PLAN_LIMIT}
            </span>
          </div>
          <div className="mb-3 h-2 overflow-hidden rounded-full bg-s2">
            <div className="bar-grow h-full rounded-full bg-amb" style={{ width: `${pct}%` }} />
          </div>
          <Link
            href="/ajustes#planes"
            className="press flex min-h-11 items-center justify-center gap-2 rounded-xl border border-ln2 text-[17px] font-medium hover:bg-s2"
          >
            <Gem className="h-4 w-4 text-ambtx" /> {t("Pasar a Pro")}
          </Link>
        </div>

        <nav className="flex flex-col gap-1 border-t border-ln p-3" aria-label={t("Cuenta")}>
          {FOOT.map((f) => link(f as (typeof MAIN)[number]))}
        </nav>
      </aside>
    </>
  );
}

/** While the clicked page loads, a small amber train runs along the bottom of its link. */
function PendingTrack() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return <span aria-hidden className="nav-pending pointer-events-none absolute inset-x-3 bottom-1 h-[2px] rounded" />;
}
