"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { LayoutGrid, List, Search, SlidersHorizontal, Table2, X } from "lucide-react";
import { EPOCHS, KINDS, SCALES, STATUSES } from "@/lib/catalog";
import { useT } from "@/lib/i18n/client";
import { SelectBox, type ListOption } from "@/components/listbox";

const SELECT =
  "h-12 rounded-xl border border-ln2 bg-s1 px-3 text-[17px] text-fg transition-[border-color,box-shadow] duration-200 hover:border-fg3 focus:border-amb focus:shadow-[0_0_0_4px_var(--amb2)] focus:outline-none";
const SELECT_ON = "border-amb bg-amb2";

export function FilterBar({
  manufacturers,
  railways,
  showPrices,
}: {
  manufacturers: string[];
  railways: string[];
  showPrices: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();

  const set = (key: string, value: string) => {
    // Read the live URL: a delayed search mustn't undo a filter picked in the meantime.
    const next = new URLSearchParams(window.location.search);
    if (value) next.set(key, value);
    else next.delete(key);
    // A new filter or order starts again from the first page (changing the view doesn't).
    if (key !== "vista") next.delete("pagina");
    next.delete("borrado");
    // Tagged "filter" so the cards slide to their new places (see ListItemMotion).
    startTransition(() =>
      router.replace(`${pathname}?${next.toString()}`, { scroll: false, transitionTypes: ["filter"] }),
    );
  };

  // Search as you type, but wait until they stop for a moment so each letter isn't a request.
  const [text, setText] = useState(params.get("q") ?? "");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const search = (value: string) => {
    setText(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => set("q", value.trim()), 300);
  };

  const view = params.get("vista") ?? "cuadricula";
  const active = ["q", "escala", "tipo", "sistema", "compania", "epoca", "fabricante", "situacion"].some((k) =>
    params.get(k),
  );
  const picked = ["escala", "tipo", "sistema", "compania", "epoca", "fabricante", "situacion"].filter((k) =>
    params.get(k),
  ).length;
  // On a phone seven dropdowns pushed every piece off the screen, so they fold away.
  const [showFilters, setShowFilters] = useState(false);

  // With nothing picked the field shows its own name ("Escala"), which is also the "all" choice.
  const select = (key: string, label: string, options: ListOption[], sort = true) => (
    <SelectBox
      ariaLabel={label}
      placeholder={label}
      value={params.get(key) ?? ""}
      onChange={(v) => set(key, v)}
      sort={sort}
      className={`${SELECT} ${params.get(key) ? SELECT_ON : ""}`}
      options={options}
    />
  );

  return (
    <div className={`flex flex-col gap-3 transition-opacity ${pending ? "opacity-60" : ""}`}>
      <div className="flex flex-wrap items-center gap-2">
        <form
          className="relative min-w-[220px] flex-1 sm:max-w-[300px]"
          onSubmit={(e) => {
            e.preventDefault();
            clearTimeout(timer.current);
            set("q", text.trim());
          }}
        >
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-fg3" />
          <input
            name="q"
            type="search"
            value={text}
            onChange={(e) => search(e.target.value)}
            placeholder={t("Buscar en la colección")}
            aria-label={t("Buscar en la colección")}
            className="h-12 w-full rounded-xl border border-ln2 bg-s1 pl-11 pr-3 text-[17px] transition-[border-color,box-shadow] duration-200 placeholder:text-fg3 hover:border-fg3 focus:border-amb focus:shadow-[0_0_0_4px_var(--amb2)] focus:outline-none"
          />
        </form>
        <button
          type="button"
          onClick={() => setShowFilters((v) => !v)}
          aria-expanded={showFilters}
          aria-controls="filtros"
          className={`press inline-flex h-12 items-center gap-2 rounded-xl border px-4 text-[17px] font-medium md:hidden ${
            picked ? "border-amb bg-amb2 text-fg" : "border-ln2 bg-s1 text-fg"
          }`}
        >
          <SlidersHorizontal className="h-5 w-5" />
          {t("Filtros")}
          {picked ? ` (${picked})` : ""}
        </button>
        <div
          id="filtros"
          className={`${showFilters ? "appear grid" : "hidden"} w-full grid-cols-2 gap-2 md:contents [&>*]:w-full md:[&>*]:w-auto`}
        >
          {select(
            "escala",
            t("Escala"),
            SCALES.map((s) => ({ value: s.id, label: `${s.label} · ${s.ratio}` })),
            false,
          )}
          {select(
            "tipo",
            t("Tipo"),
            KINDS.map((k) => ({ value: k.id, label: t(k.label) })),
          )}
          {select(
            "compania",
            t("Compañía"),
            railways.map((r) => ({ value: r, label: t(r) })),
          )}
          {select(
            "epoca",
            t("Época"),
            EPOCHS.map((e) => ({ value: e, label: t("Época {e}", { e }) })),
          )}
          {select("sistema", t("Sistema"), [
            { value: "digital", label: t("Digital") },
            { value: "analogico", label: t("Analógico") },
          ])}
          {select(
            "fabricante",
            t("Fabricante"),
            manufacturers.map((m) => ({ value: m, label: m })),
          )}
          {select(
            "situacion",
            t("Situación"),
            STATUSES.map((s) => ({ value: s.id, label: t(s.label) })),
          )}
        </div>
        {active && (
          <button
            onClick={() => {
              setText("");
              clearTimeout(timer.current);
              // Clear the filters but keep how the list is shown and sorted.
              const keep = new URLSearchParams();
              for (const k of ["vista", "orden"]) {
                const v = params.get(k);
                if (v) keep.set(k, v);
              }
              const qs = keep.toString();
              startTransition(() =>
                router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { transitionTypes: ["filter"] }),
              );
            }}
            className="press inline-flex h-12 items-center gap-1.5 rounded-xl px-3 text-[17px] font-medium text-ambtx hover:bg-s2"
          >
            <X className="h-5 w-5" /> {t("Quitar filtros")}
          </button>
        )}

        <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
          <div className="min-w-0 flex-1 sm:flex-none">
            <SelectBox
              ariaLabel={t("Ordenar")}
              value={
                !showPrices && params.get("orden") === "valor" ? "recientes" : (params.get("orden") ?? "recientes")
              }
              onChange={(v) => set("orden", v === "recientes" ? "" : v)}
              align="right"
              className={SELECT}
              options={[
                { value: "recientes", label: t("Fecha de alta") },
                { value: "nombre", label: t("Nombre") },
                ...(showPrices ? [{ value: "valor", label: t("Valor") }] : []),
                { value: "referencia", label: t("Referencia") },
                { value: "compra", label: t("Fecha de compra") },
              ]}
            />
          </div>
          <div className="flex rounded-xl border border-ln2 bg-s1 p-1" role="group" aria-label={t("Vista")}>
            {[
              { id: "cuadricula", icon: LayoutGrid, label: t("Cuadrícula") },
              { id: "lista", icon: List, label: t("Lista") },
              { id: "tabla", icon: Table2, label: t("Tabla") },
            ].map((v) => (
              <button
                key={v.id}
                onClick={() => set("vista", v.id === "cuadricula" ? "" : v.id)}
                aria-pressed={view === v.id}
                aria-label={v.label}
                className={`press flex h-10 min-w-10 items-center justify-center gap-2 rounded-lg px-2.5 text-[16px] font-medium ${view === v.id ? "bg-s2 text-fg shadow-[inset_0_0_0_1px_var(--ln2)]" : "text-fg2 hover:text-fg"}`}
              >
                <v.icon className={`h-5 w-5 ${view === v.id ? "text-ambtx" : ""}`} />
                <span className="hidden md:inline">{v.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
