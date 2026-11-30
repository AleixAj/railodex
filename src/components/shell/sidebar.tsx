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
  TrainFront,
  TrainTrack,
  Wrench,
  X,
} from "lucide-react";
import { FREE_PLAN_LIMIT } from "@/lib/catalog";

const MAIN = [
  { href: "/", label: "Inicio", icon: Home },
  { href: "/coleccion", label: "Colección", icon: Library, count: true },
  { href: "/composiciones", label: "Composiciones", icon: TrainTrack },
  { href: "/deseos", label: "Deseos y preventas", icon: Heart },
  { href: "/mantenimiento", label: "Mantenimiento", icon: Wrench },
  { href: "/ubicaciones", label: "Ubicaciones", icon: MapPin },
  { href: "/digital", label: "Digital", icon: Cpu },
  { href: "/estadisticas", label: "Estadísticas", icon: BarChart3 },
];
const FOOT = [
  { href: "/importar", label: "Importar / exportar", icon: ArrowLeftRight },
  { href: "/ajustes", label: "Ajustes y perfil", icon: Settings },
];

export function Sidebar({ count, open, onClose }: { count: number; open: boolean; onClose: () => void }) {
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
        <span className="flex-1">{item.label}</span>
        {"count" in item && item.count && (
          <span className="rounded-md bg-s2 px-1.5 font-mono text-[15px] text-fg2">{count}</span>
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
            aria-label="Railodex, ir al inicio"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amb text-[#1a1714] shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]">
              <TrainFront className="h-[22px] w-[22px]" strokeWidth={2} />
            </span>
            <span className="font-display text-[24px] font-bold tracking-tight">Railodex</span>
          </Link>
          <button
            onClick={onClose}
            className="press ml-auto flex h-12 w-12 items-center justify-center rounded-xl text-fg2 hover:bg-s2 lg:hidden"
            aria-label="Cerrar menú"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-3" aria-label="Principal">
          {MAIN.map(link)}
        </nav>

        <div className="mx-3 mb-3 rounded-xl border border-ln bg-s1 p-3">
          <div className="mb-2 flex items-center justify-between text-[16px]">
            <span className="text-fg2">Plan Gratis</span>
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
            <Gem className="h-4 w-4 text-ambtx" /> Pasar a Pro
          </Link>
        </div>

        <nav className="flex flex-col gap-1 border-t border-ln p-3" aria-label="Cuenta">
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
