"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
  type KeyboardEvent,
} from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  Cpu,
  Heart,
  Home,
  Library,
  MapPin,
  Plus,
  Search,
  Settings,
  TrainTrack,
  Trash2,
  Warehouse,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import { PhotoBox } from "@/components/ui";
import type { Kind } from "@/lib/catalog";
import { useT } from "@/lib/i18n/client";
import { msg } from "@/lib/i18n/translate";
import { globalSearch, type SearchHit } from "@/app/(app)/search-actions";

// Pages you can jump to by name. `words` are other ways people may call them.
const PAGES: { href: string; label: string; icon: LucideIcon; words: string }[] = [
  { href: "/", label: msg("Inicio"), icon: Home, words: "inicio home avisos" },
  { href: "/coleccion", label: msg("Colección"), icon: Library, words: "coleccion trenes locomotoras" },
  { href: "/anadir", label: msg("Añadir artículo"), icon: Plus, words: "nuevo añadir crear" },
  { href: "/composiciones", label: msg("Composiciones"), icon: TrainTrack, words: "trenes composiciones" },
  { href: "/deseos", label: msg("Reservas de compra"), icon: Heart, words: "deseos reservas preventas comprar" },
  { href: "/mantenimiento", label: msg("Mantenimiento"), icon: Wrench, words: "mantenimiento limpieza engrase horas" },
  { href: "/ubicaciones", label: msg("Ubicaciones"), icon: MapPin, words: "ubicaciones vitrinas qr etiquetas" },
  { href: "/almacen", label: msg("Almacén 3D"), icon: Warehouse, words: "almacen estanterias baldas" },
  { href: "/digital", label: msg("Digital"), icon: Cpu, words: "digital dcc decoder direcciones cv" },
  { href: "/estadisticas", label: msg("Estadísticas"), icon: BarChart3, words: "estadisticas valor gasto" },
  {
    href: "/importar",
    label: msg("Importar / exportar"),
    icon: ArrowLeftRight,
    words: "importar exportar csv copia seguro",
  },
  { href: "/ajustes", label: msg("Ajustes y perfil"), icon: Settings, words: "ajustes perfil cuenta letra tema" },
  { href: "/papelera", label: msg("Papelera"), icon: Trash2, words: "papelera borrados eliminados recuperar" },
];

const TYPE_LABEL: Record<SearchHit["type"], string> = {
  item: msg("Artículo"),
  composition: msg("Composición"),
  wish: msg("Reserva de compra"),
};

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

type Entry = { key: string; href: string; title: string; detail?: string; icon?: LucideIcon; hit?: SearchHit };

/**
 * Search everything from anywhere: pieces, trains, wishes and the app's pages.
 * Opens with Ctrl+K (⌘K on a Mac), with "/" or by tapping the search field in the top bar.
 */
export function CommandPalette() {
  const t = useT();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [active, setActive] = useState(0);
  const [searching, startSearch] = useTransition();
  // The shortcut is ⌘K on Apple devices and Ctrl K elsewhere (false while rendering on the server).
  const mac = useSyncExternalStore(
    noSubscribe,
    () => /Mac|iPhone|iPad/.test(navigator.platform),
    () => false,
  );
  const latest = useRef("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const open = () => openDialog(dialog.current, input.current);

  useEffect(() => {
    const open = () => openDialog(dialog.current, input.current);
    const onKey = (e: globalThis.KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [contenteditable]");
      if ((e.key === "k" || e.key === "K") && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        open();
      } else if (e.key === "/" && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        open();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  // Ask the server once they stop typing for a moment; drop answers that arrive late.
  const type = (value: string) => {
    setQuery(value);
    setActive(0);
    const q = value.trim();
    latest.current = q;
    clearTimeout(timer.current);
    if (q.length < 2) {
      setHits([]);
      return;
    }
    timer.current = setTimeout(
      () =>
        startSearch(async () => {
          // Offline or a failed request: show no results instead of taking the page down.
          const found = await globalSearch(q).catch(() => [] as SearchHit[]);
          if (latest.current === q) {
            setHits(found);
            setActive(0);
          }
        }),
      200,
    );
  };

  const entries = useMemo<Entry[]>(() => {
    const q = fold(query.trim());
    const pages = PAGES.filter((p) => !q || fold(`${t(p.label)} ${p.words}`).includes(q))
      .slice(0, q ? 4 : PAGES.length)
      .map((p) => ({ key: `page:${p.href}`, href: p.href, title: t(p.label), icon: p.icon }));
    const found = hits.map((h) => ({
      key: `${h.type}:${h.id}`,
      href: h.href,
      title: h.title,
      detail: [t(TYPE_LABEL[h.type]), h.detail].filter(Boolean).join(" · "),
      hit: h,
    }));
    const all: Entry[] = [...found, ...pages];
    if (q.length >= 2) {
      all.push({
        key: "all",
        href: `/coleccion?q=${encodeURIComponent(query.trim())}`,
        title: t("Ver todo lo que coincide en la colección"),
        icon: ArrowRight,
      });
    }
    return all;
  }, [hits, query, t]);

  const go = (e: Entry) => {
    dialog.current?.close();
    type("");
    router.push(e.href);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(entries.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter" && entries[active]) {
      e.preventDefault();
      go(entries[active]);
    }
  };

  useEffect(() => {
    document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, listId]);

  const q = query.trim();
  const firstPage = entries.findIndex((e) => e.key.startsWith("page:"));

  return (
    <>
      <button
        type="button"
        onClick={open}
        className="relative ml-auto flex h-12 w-full min-w-0 max-w-[420px] items-center gap-3 rounded-xl border border-ln2 bg-s1 pl-3.5 pr-2 text-left text-[17px] text-fg3 transition-[border-color] duration-200 hover:border-fg3"
        aria-haspopup="dialog"
      >
        <Search className="h-5 w-5 flex-none" />
        <span className="min-w-0 flex-1 truncate">{t("Buscar artículos, referencias, matrículas…")}</span>
        <kbd className="hidden flex-none rounded-md border border-ln2 px-1.5 font-mono text-[14px] text-fg3 md:inline">
          {mac ? "⌘K" : "Ctrl K"}
        </kbd>
      </button>

      <dialog
        ref={dialog}
        aria-label={t("Buscar en Railodex")}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
        className="mx-auto mt-[8vh] mb-auto w-[min(640px,calc(100%-24px))] overflow-hidden rounded-2xl border border-ln2 bg-s1 p-0 text-fg backdrop:bg-black/60"
      >
        <div className="flex items-center gap-3 border-b border-ln px-4">
          <Search className="h-5 w-5 flex-none text-fg3" />
          <input
            ref={input}
            value={query}
            onChange={(e) => type(e.target.value)}
            onKeyDown={onKeyDown}
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={entries[active] ? `${listId}-${active}` : undefined}
            aria-autocomplete="list"
            aria-label={t("Buscar en Railodex")}
            placeholder={t("Busca un artículo, una referencia, un tren o una página")}
            className="h-16 min-w-0 flex-1 bg-transparent text-[19px] placeholder:text-fg3 focus:outline-none"
            autoComplete="off"
            spellCheck={false}
          />
          <button
            onClick={() => dialog.current?.close()}
            aria-label={t("Cerrar")}
            className="flex h-11 w-11 flex-none items-center justify-center rounded-lg text-fg3 hover:bg-s2 hover:text-fg"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <ul id={listId} role="listbox" aria-label={t("Resultados")} className="max-h-[60vh] overflow-y-auto p-2">
          {q.length >= 2 && hits.length === 0 && !searching && (
            <li className="px-3 py-3 text-fg3" role="presentation">
              {t("No hay artículos, trenes ni reservas con «{q}».", { q })}
            </li>
          )}
          {entries.map((e, i) => (
            <li key={e.key} role="presentation">
              {i === firstPage && (
                <p className="px-3 pb-1 pt-3 font-mono text-[14px] uppercase tracking-[0.06em] text-fg3">{t("Ir a")}</p>
              )}
              <div
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseMove={() => setActive(i)}
                onClick={() => go(e)}
                className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl px-3 py-2 ${
                  i === active ? "bg-s2 shadow-[inset_0_0_0_1px_var(--ln2)]" : ""
                }`}
              >
                {e.hit?.type === "item" ? (
                  <span className="h-10 w-14 flex-none overflow-hidden rounded-md border border-ln">
                    <PhotoBox src={e.hit.photo} alt="" kind={e.hit.kind as Kind} />
                  </span>
                ) : e.hit ? (
                  <span className="flex h-10 w-14 flex-none items-center justify-center rounded-md border border-ln text-fg3">
                    {e.hit.type === "composition" ? <TrainTrack className="h-5 w-5" /> : <Heart className="h-5 w-5" />}
                  </span>
                ) : e.icon ? (
                  <span className="flex h-10 w-14 flex-none items-center justify-center text-fg3">
                    <e.icon className="h-5 w-5" />
                  </span>
                ) : null}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{e.title}</span>
                  {e.detail && <span className="block truncate text-[15px] text-fg3">{e.detail}</span>}
                </span>
                {i === active && <ArrowRight className="h-5 w-5 flex-none text-ambtx" aria-hidden />}
              </div>
            </li>
          ))}
        </ul>
        <p className="hidden border-t border-ln px-4 py-2.5 text-[15px] text-fg3 sm:block">
          {t("↑ ↓ para moverte · Intro para abrir · Esc para cerrar")}
        </p>
      </dialog>
    </>
  );
}

const noSubscribe = () => () => {};

function openDialog(dialog: HTMLDialogElement | null, input: HTMLInputElement | null) {
  if (!dialog || dialog.open) return;
  dialog.showModal();
  input?.select();
}
