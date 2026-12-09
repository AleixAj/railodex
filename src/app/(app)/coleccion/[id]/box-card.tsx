"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Package, PackagePlus, Pencil, Plus, Search, X } from "lucide-react";
import { Card, SectionTitle, btn, field, Label } from "@/components/ui";
import { SelectBox } from "@/components/listbox";
import { useT } from "@/lib/i18n/client";
import { createBox, putInBox, renameBox, takeOutOfBox } from "./box-actions";

export type BoxPiece = { id: string; name: string; ref: string };

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

export function BoxCard({
  itemId,
  suggestedName,
  box,
  members,
  boxes,
  candidates,
}: {
  itemId: string;
  /** Name offered for a new box: the piece's maker and reference. */
  suggestedName: string;
  box: { id: string; name: string } | null;
  /** The other pieces in this piece's box. */
  members: BoxPiece[];
  /** The user's other boxes, to put this piece into one. */
  boxes: { id: string; name: string; count: number }[];
  /** Pieces in no box, that could be added to this one. */
  candidates: BoxPiece[];
}) {
  const t = useT();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"" | "new" | "join" | "rename">("");
  const [name, setName] = useState(suggestedName);
  const [target, setTarget] = useState(boxes[0]?.id ?? "");
  const run = (fn: () => Promise<{ error?: string }>) =>
    start(async () => {
      const res = await fn();
      setError(res.error ?? "");
      if (!res.error) setMode("");
    });

  return (
    <Card className="p-5">
      <SectionTitle
        aside={box && mode !== "rename" ? <AddPieces boxId={box.id} itemId={itemId} candidates={candidates} /> : null}
      >
        {t("Caja o set")}
      </SectionTitle>

      {box ? (
        <>
          {mode === "rename" ? (
            <form
              className="mt-3 flex flex-col gap-2 sm:flex-row"
              onSubmit={(e) => {
                e.preventDefault();
                run(() => renameBox(box.id, name, itemId));
              }}
            >
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={200}
                aria-label={t("Nombre de la caja")}
                className={field}
                autoFocus
              />
              <div className="flex gap-2">
                <button className={btn.primary} disabled={pending}>
                  {t("Guardar")}
                </button>
                <button type="button" onClick={() => setMode("")} className={btn.secondary}>
                  {t("Cancelar")}
                </button>
              </div>
            </form>
          ) : (
            <div className="mt-3 flex items-start gap-3 rounded-xl border border-amb/40 bg-amb2 p-3">
              <Package className="mt-0.5 h-6 w-6 flex-none text-ambtx" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{box.name}</p>
                <p className="text-[16px] text-fg2">
                  {members.length === 0
                    ? t("De momento solo está este artículo.")
                    : members.length === 1
                      ? t("Va junto con 1 artículo más.")
                      : t("Va junto con {n} artículos más.", { n: members.length })}
                </p>
              </div>
              <button
                onClick={() => {
                  setName(box.name);
                  setMode("rename");
                }}
                aria-label={t("Cambiar el nombre de la caja")}
                className="flex h-11 w-11 flex-none items-center justify-center rounded-lg text-fg2 hover:bg-s2 hover:text-fg"
              >
                <Pencil className="h-5 w-5" />
              </button>
            </div>
          )}
          {members.length > 0 && (
            <ul className="mt-3 flex flex-col divide-y divide-ln">
              {members.map((m) => (
                <li key={m.id} className="flex items-center gap-2 py-1.5">
                  <Link href={`/coleccion/${m.id}`} className="min-h-11 min-w-0 flex-1 py-1.5 hover:text-ambtx">
                    <span className="block truncate font-medium">{m.name}</span>
                    {m.ref && <span className="block truncate font-mono text-[15px] text-fg3">{m.ref}</span>}
                  </Link>
                  <button
                    disabled={pending}
                    onClick={() => run(() => takeOutOfBox(m.id, itemId))}
                    aria-label={t("Sacar {name} de la caja", { name: m.name })}
                    className="flex h-11 w-11 flex-none items-center justify-center rounded-lg text-fg3 hover:bg-s2 hover:text-red"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button
            disabled={pending}
            onClick={() => run(() => takeOutOfBox(itemId))}
            className={`${btn.ghost} mt-2 -ml-3`}
          >
            {t("Sacar este artículo de la caja")}
          </button>
        </>
      ) : mode === "new" ? (
        <form
          className="appear mt-3 flex flex-col gap-3 rounded-xl border border-ln bg-s3 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => createBox(itemId, name));
          }}
        >
          <div>
            <Label htmlFor="box-name">{t("Nombre de la caja")}</Label>
            <input
              id="box-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={200}
              className={field}
              placeholder={t("p. ej. Set de 3 coches Talgo")}
              autoFocus
            />
          </div>
          <div className="flex gap-2">
            <button className={btn.primary} disabled={pending}>
              {pending ? t("Guardando…") : t("Crear la caja")}
            </button>
            <button type="button" onClick={() => setMode("")} className={btn.secondary}>
              {t("Cancelar")}
            </button>
          </div>
        </form>
      ) : mode === "join" ? (
        <form
          className="appear mt-3 flex flex-col gap-3 rounded-xl border border-ln bg-s3 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (target) run(() => putInBox(itemId, target));
          }}
        >
          <div>
            <Label>{t("¿En qué caja?")}</Label>
            <SelectBox
              ariaLabel={t("¿En qué caja?")}
              value={target}
              onChange={setTarget}
              options={boxes.map((b) => ({
                value: b.id,
                label: `${b.name} (${b.count === 1 ? t("1 artículo") : t("{n} artículos", { n: b.count })})`,
              }))}
            />
          </div>
          <div className="flex gap-2">
            <button className={btn.primary} disabled={pending || !target}>
              {t("Meter en la caja")}
            </button>
            <button type="button" onClick={() => setMode("")} className={btn.secondary}>
              {t("Cancelar")}
            </button>
          </div>
        </form>
      ) : (
        <>
          <p className="mt-3 text-[17px] text-fg3">
            {t(
              "¿Venía en una caja con otros artículos, como un set de coches con una sola referencia? Júntalos aquí para no perder cuáles van juntos.",
            )}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => setMode("new")} className={btn.secondary}>
              <PackagePlus className="h-5 w-5" /> {t("Crear una caja")}
            </button>
            {boxes.length > 0 && (
              <button onClick={() => setMode("join")} className={btn.secondary}>
                <Package className="h-5 w-5" /> {t("Meter en una caja que ya tengo")}
              </button>
            )}
          </div>
        </>
      )}
      {error && (
        <p role="alert" className="mt-2 text-red">
          {error}
        </p>
      )}
    </Card>
  );
}

/** Dialog to add more pieces to the box, with a search box for long collections. */
function AddPieces({ boxId, itemId, candidates }: { boxId: string; itemId: string; candidates: BoxPiece[] }) {
  const t = useT();
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [pending, start] = useTransition();
  const [added, setAdded] = useState<string[]>([]);
  const [error, setError] = useState("");
  const shown = useMemo(() => {
    const q = fold(query.trim());
    const list = q ? candidates.filter((c) => fold(`${c.name} ${c.ref}`).includes(q)) : candidates;
    return list.slice(0, 50);
  }, [candidates, query]);

  if (candidates.length === 0 && added.length === 0) return null;
  return (
    <>
      <button onClick={() => dialog.current?.showModal()} className={`${btn.secondary} h-10`}>
        <Plus className="h-5 w-5" /> {t("Añadir")}
      </button>
      <dialog
        ref={dialog}
        onClose={() => setAdded([])}
        className="m-auto w-[min(480px,calc(100%-32px))] rounded-xl border border-ln2 bg-s1 p-5 text-fg backdrop:bg-black/60"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">{t("Añadir a la caja")}</h2>
          <button
            onClick={() => dialog.current?.close()}
            aria-label={t("Cerrar")}
            className="rounded p-1 text-fg3 hover:text-fg"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="relative mt-3">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-fg3" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("Buscar por nombre o referencia")}
            aria-label={t("Buscar por nombre o referencia")}
            className={`${field} pl-11`}
            autoFocus
          />
        </div>
        {error && (
          <p role="alert" className="mt-2 text-red">
            {error}
          </p>
        )}
        <ul className="mt-3 flex max-h-[50vh] flex-col gap-1.5 overflow-y-auto">
          {shown.length === 0 && <li className="py-3 text-fg3">{t("Ningún artículo coincide.")}</li>}
          {shown.map((c) => {
            const inside = added.includes(c.id);
            return (
              <li key={c.id} className="flex items-center gap-3 rounded-lg border border-ln px-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{c.name}</span>
                  {c.ref && <span className="block truncate font-mono text-[15px] text-fg3">{c.ref}</span>}
                </span>
                {inside ? (
                  <span className="text-[16px] text-grn">{t("Dentro")}</span>
                ) : (
                  <button
                    disabled={pending}
                    onClick={() =>
                      start(async () => {
                        const res = await putInBox(c.id, boxId, itemId);
                        if (res.error) setError(res.error);
                        else setAdded((a) => [...a, c.id]);
                      })
                    }
                    className={`${btn.secondary} h-10 min-h-10 px-3`}
                  >
                    {t("Añadir")}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </dialog>
    </>
  );
}
