"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState, useSyncExternalStore, useTransition } from "react";
import { Box, ChevronRight, LayoutGrid, MoveRight, Search, Settings2, Trash2, X } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import {
  fits,
  matchesSearch,
  parseSlot,
  sameSlot,
  slotKey,
  slotParts,
  type ShelfItem,
  type Warehouse,
} from "@/lib/warehouse";
import { btn, Card, field, PhotoBox, ScaleBadge } from "@/components/ui";
import { deleteWarehouse, placeItem } from "./actions";
import { WarehousePlan } from "./plan";
import { WarehouseSetup } from "./setup";
import type { Cell } from "./scene";

// Three.js is big: only downloaded when the 3D view opens, and never on the server.
const WarehouseScene = dynamic(() => import("./scene"), {
  ssr: false,
  loading: () => <Loading3D />,
});

type View = "3d" | "plan";

export function WarehouseView({
  warehouse,
  items,
  initialSlot,
  placingId,
}: {
  warehouse: Warehouse;
  items: ShelfItem[];
  initialSlot: string | null;
  placingId: string | null;
}) {
  const t = useT();
  const theme = useTheme();
  const auto3D = useSyncExternalStore(noSubscribe, wants3D, () => false);
  const [chosenView, setChosenView] = useState<View | null>(null);
  const view: View = chosenView ?? (auto3D ? "3d" : "plan");

  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(() => {
    const s = parseSlot(initialSlot);
    return s && fits(s, warehouse) ? slotKey(s) : null;
  });
  const [placing, setPlacing] = useState<ShelfItem | null>(() => items.find((i) => i.id === placingId) ?? null);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const searching = query.trim().length > 0;
  const results = useMemo(
    () => (searching ? items.filter((i) => matchesSearch(i, query)) : []),
    [items, query, searching],
  );

  // Pieces per shelf, and how many of them match the search.
  const cells = useMemo(() => {
    const out: Record<string, Cell> = {};
    const hits = new Set(results.map((r) => r.id));
    for (const item of items) {
      if (!item.slot) continue;
      const key = slotKey(item.slot);
      const cell = (out[key] ??= { count: 0, matches: 0 });
      cell.count++;
      if (hits.has(item.id)) cell.matches++;
    }
    return out;
  }, [items, results]);

  const placed = items.filter((i) => i.slot).length;
  const selectedSlot = parseSlot(selected);
  const onShelf = selectedSlot ? items.filter((i) => sameSlot(i.slot, selectedSlot)) : [];

  function select(key: string | null) {
    setError(null);
    if (key && placing) {
      put(placing, key);
      return;
    }
    setSelected(key);
    window.history.replaceState(null, "", key ? `/almacen?c=${key}` : "/almacen");
  }

  function put(item: ShelfItem, key: string | null) {
    setError(null);
    startTransition(async () => {
      const res = await placeItem(item.id, key);
      if (res.error) {
        setError(res.error);
        return;
      }
      setPlacing(null);
      if (key) {
        setSelected(key);
        window.history.replaceState(null, "", `/almacen?c=${key}`);
      }
    });
  }

  function startPlacing(item: ShelfItem) {
    setError(null);
    setQuery("");
    setPlacing(item);
  }

  const visualProps = { warehouse, cells, selected, searching, placing: !!placing };

  return (
    <div className="flex flex-col gap-3">
      {/* Search + view switch + settings */}
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-0 flex-1 basis-64">
          <span className="sr-only">{t("Buscar en el almacén")}</span>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-fg3" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("Buscar artículo, marca, referencia o balda (A-2-1)")}
            className={`${field} pl-11`}
          />
        </label>
        <div className="flex rounded-xl border border-ln2 bg-s1 p-1" role="group" aria-label={t("Vista")}>
          {(
            [
              ["3d", t("3D"), Box],
              ["plan", t("Plano"), LayoutGrid],
            ] as const
          ).map(([value, label, Icon]) => (
            <button
              key={value}
              type="button"
              onClick={() => setChosenView(value)}
              aria-pressed={view === value}
              className={`press flex h-10 items-center gap-2 rounded-lg px-3 text-[16px] font-medium ${
                view === value ? "bg-s2 text-fg shadow-[inset_0_0_0_1px_var(--ln)]" : "text-fg2 hover:text-fg"
              }`}
            >
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </div>
        <button type="button" className={btn.secondary} onClick={() => setEditing((v) => !v)} aria-expanded={editing}>
          <Settings2 className="h-5 w-5" /> {t("Tamaño")}
        </button>
      </div>

      {editing && (
        <Card className="p-5">
          <WarehouseSetup current={warehouse} onDone={() => setEditing(false)} />
          <DeleteWarehouse />
        </Card>
      )}

      {placing && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-3 rounded-xl border border-amb/60 bg-amb2 px-4 py-3 text-[17px]"
        >
          <MoveRight className="h-5 w-5 flex-none text-ambtx" />
          <span className="flex-1">
            {t("Toca la balda donde va «{name}».", { name: placing.name })}
            {pending && ` ${t("Guardando…")}`}
          </span>
          <button type="button" className={btn.ghost} onClick={() => setPlacing(null)}>
            {t("Cancelar")}
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="text-[17px] text-red">
          {error}
        </p>
      )}

      <div className="grid gap-3 lg:grid-cols-[1fr_360px]">
        <Card className="overflow-hidden">
          {view === "3d" ? (
            <div className="relative h-[min(62vh,560px)] min-h-[360px]">
              <WarehouseScene {...visualProps} theme={theme} onSelect={select} />
              <p className="pointer-events-none absolute bottom-2 left-3 font-mono text-[13px] text-fg3">
                {t("Arrastra para girar · rueda para acercar · clic derecho para mover")}
              </p>
            </div>
          ) : (
            <WarehousePlan {...visualProps} onSelect={select} />
          )}
        </Card>

        <Card className="flex max-h-[min(62vh,560px)] min-h-[360px] flex-col overflow-hidden">
          {searching ? (
            <Panel title={t(results.length === 1 ? "{n} resultado" : "{n} resultados", { n: results.length })}>
              {results.length === 0 && <p className="p-4 text-fg2">{t("No hay ningún artículo que coincida.")}</p>}
              {results.map((item) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  onClick={() => (item.slot ? select(slotKey(item.slot)) : startPlacing(item))}
                  aside={
                    item.slot ? (
                      <SlotChip slotKeyValue={slotKey(item.slot)} />
                    ) : (
                      <span className="text-[15px] text-ambtx">{t("Colocar")}</span>
                    )
                  }
                />
              ))}
            </Panel>
          ) : selectedSlot ? (
            <ShelfPanel
              slotParts={slotParts(selectedSlot, t)}
              items={onShelf}
              candidates={items.filter((i) => !sameSlot(i.slot, selectedSlot))}
              pending={pending}
              onAdd={(item) => put(item, slotKey(selectedSlot))}
              onRemove={(item) => put(item, null)}
              onMove={startPlacing}
              onClose={() => select(null)}
            />
          ) : (
            <Panel title={t("{placed} de {total} artículos colocados", { placed, total: items.length })}>
              <p className="px-4 pt-3 pb-2 text-[16px] text-fg2">
                {t("Elige una balda para ver qué hay o añadir artículos. Busca arriba para saber dónde está algo.")}
              </p>
              {items
                .filter((i) => !i.slot)
                .map((item) => (
                  <ItemRow
                    key={item.id}
                    item={item}
                    onClick={() => startPlacing(item)}
                    aside={<span className="text-[15px] text-ambtx">{t("Colocar")}</span>}
                  />
                ))}
            </Panel>
          )}
        </Card>
      </div>
    </div>
  );
}

function Panel({
  title,
  aside,
  children,
}: {
  title: React.ReactNode;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <>
      <div className="flex min-h-14 items-center gap-2 border-b border-ln px-4 py-2">
        <h2 className="flex-1 text-[18px] font-semibold">{title}</h2>
        {aside}
      </div>
      <div className="flex-1 divide-y divide-ln overflow-y-auto">{children}</div>
    </>
  );
}

function ShelfPanel({
  slotParts: parts,
  items,
  candidates,
  pending,
  onAdd,
  onRemove,
  onMove,
  onClose,
}: {
  slotParts: string[];
  items: ShelfItem[];
  candidates: ShelfItem[];
  pending: boolean;
  onAdd: (item: ShelfItem) => void;
  onRemove: (item: ShelfItem) => void;
  onMove: (item: ShelfItem) => void;
  onClose: () => void;
}) {
  const t = useT();
  const [adding, setAdding] = useState("");
  const [open, setOpen] = useState(false);
  const found = open ? candidates.filter((i) => matchesSearch(i, adding)).slice(0, 30) : [];

  return (
    <Panel
      title={
        <span className="flex flex-wrap items-center gap-1">
          {parts.map((p, i) => (
            <span key={p} className="flex items-center gap-1">
              {i > 0 && <ChevronRight className="h-4 w-4 text-fg3" />}
              {p}
            </span>
          ))}
        </span>
      }
      aside={
        <button type="button" onClick={onClose} className={btn.ghost} aria-label={t("Cerrar")}>
          <X className="h-5 w-5" />
        </button>
      }
    >
      {items.length === 0 && <p className="p-4 text-fg2">{t("Esta balda está vacía.")}</p>}
      {items.map((item) => (
        <div key={item.id} className="flex items-center gap-1 pr-2">
          <ItemRow item={item} href={`/coleccion/${item.id}`} />
          <button
            type="button"
            className={btn.ghost}
            onClick={() => onMove(item)}
            disabled={pending}
            title={t("Mover a otra balda")}
            aria-label={t("Mover «{name}» a otra balda", { name: item.name })}
          >
            <MoveRight className="h-5 w-5" />
          </button>
          <button
            type="button"
            className={btn.ghost}
            onClick={() => onRemove(item)}
            disabled={pending}
            title={t("Quitar de la balda")}
            aria-label={t("Quitar «{name}» de la balda", { name: item.name })}
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      ))}

      <div className="p-3">
        {!open ? (
          <button type="button" className={`${btn.secondary} w-full`} onClick={() => setOpen(true)}>
            {t("Añadir artículos a esta balda")}
          </button>
        ) : (
          <div className="flex flex-col gap-2">
            <input
              type="search"
              autoFocus
              value={adding}
              onChange={(e) => setAdding(e.target.value)}
              placeholder={t("Buscar en la colección")}
              aria-label={t("Buscar en la colección")}
              className={field}
            />
            <div className="divide-y divide-ln rounded-xl border border-ln">
              {found.length === 0 && (
                <p className="p-3 text-[16px] text-fg2">{t("No hay ningún artículo que coincida.")}</p>
              )}
              {found.map((item) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  onClick={() => onAdd(item)}
                  disabled={pending}
                  aside={item.slot ? <SlotChip slotKeyValue={slotKey(item.slot)} /> : undefined}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </Panel>
  );
}

function ItemRow({
  item,
  href,
  onClick,
  aside,
  disabled,
}: {
  item: ShelfItem;
  href?: string;
  onClick?: () => void;
  aside?: React.ReactNode;
  disabled?: boolean;
}) {
  const body = (
    <>
      <div className="h-11 w-14 flex-none overflow-hidden rounded-md border border-ln">
        <PhotoBox src={item.cover} alt="" kind={item.kind} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{item.name}</p>
        <p className="truncate text-[15px] text-fg3">
          {[item.manufacturer, item.catalog_ref].filter(Boolean).join(" · ")}
        </p>
      </div>
      {aside ?? <ScaleBadge scale={item.scale} />}
    </>
  );
  const cls = "flex min-w-0 flex-1 items-center gap-3 p-3 text-left hover:bg-s2/50 disabled:opacity-50";
  if (href)
    return (
      <Link href={href} className={cls}>
        {body}
      </Link>
    );
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={`${cls} w-full`}>
      {body}
    </button>
  );
}

function SlotChip({ slotKeyValue }: { slotKeyValue: string }) {
  return (
    <span className="rounded-md border border-amb/50 bg-amb2 px-2 py-0.5 font-mono text-[15px] font-semibold text-ambtx">
      {slotKeyValue}
    </span>
  );
}

function DeleteWarehouse() {
  const t = useT();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-ln pt-4">
      <p className="flex-1 text-[16px] text-fg3">
        {t("Borrar el almacén no borra artículos: solo los quita de las baldas.")}
      </p>
      <button
        type="button"
        className={btn.danger}
        disabled={pending}
        onClick={() => {
          if (!window.confirm(t("¿Borrar el almacén? Los artículos se quedan en la colección, sin balda."))) return;
          startTransition(async () => {
            const res = await deleteWarehouse();
            if (res.error) setError(res.error);
          });
        }}
      >
        <Trash2 className="h-5 w-5" /> {t("Borrar almacén")}
      </button>
      {error && (
        <p role="alert" className="w-full text-[17px] text-red">
          {error}
        </p>
      )}
    </div>
  );
}

function Loading3D() {
  const t = useT();
  return (
    <div className="flex h-full items-center justify-center font-mono text-[16px] text-fg3">{t("Cargando 3D…")}</div>
  );
}

// ─── Browser checks ──────────────────────────────────────────

const noSubscribe = () => () => {};

let has3D: boolean | null = null;
/** 3D opens first on wide screens that can draw WebGL; phones start with the plan. */
function wants3D() {
  if (has3D === null) {
    try {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
      has3D = Boolean(gl);
      // Browsers allow only a few WebGL contexts: free the test one.
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      has3D = false;
    }
  }
  return has3D && window.innerWidth >= 640;
}

/** The app theme (the <html data-theme> attribute), following changes from the toggle. */
function useTheme(): "oscuro" | "claro" {
  return useSyncExternalStore(
    (onChange) => {
      const observer = new MutationObserver(onChange);
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
      return () => observer.disconnect();
    },
    () => (document.documentElement.dataset.theme === "claro" ? "claro" : "oscuro"),
    () => "oscuro",
  );
}
