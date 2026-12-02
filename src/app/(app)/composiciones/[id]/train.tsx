"use client";

import Link from "next/link";
import { addTransitionType, useOptimistic, useRef, useState, useTransition } from "react";
import { Check, ChevronLeft, ChevronRight, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { KINDS, type Kind } from "@/lib/catalog";
import { PhotoBox, ScaleBadge, btn, field } from "@/components/ui";
import { ListItemMotion } from "@/components/motion";
import { msg } from "@/lib/i18n/translate";
import {
  addToComposition,
  deleteComposition,
  removeFromComposition,
  renameComposition,
  reorderComposition,
} from "../actions";
import { useT } from "@/lib/i18n/client";

export type Candidate = { id: string; name: string; kind: Kind; scale: string; ref: string; cover?: string };

export type Member = {
  id: string;
  name: string;
  kind: Kind;
  scale: string;
  ref: string;
  cover?: string;
  sold?: boolean;
};

export function CompositionHeader({ id, name }: { id: string; name: string }) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <div className="flex flex-wrap items-center gap-3">
      {editing ? (
        <form
          className="flex flex-1 gap-2"
          action={(fd) =>
            start(async () => {
              await renameComposition(id, String(fd.get("name") ?? ""));
              setEditing(false);
            })
          }
        >
          <input
            name="name"
            defaultValue={name}
            aria-label={t("Nombre")}
            className={`${field} max-w-md text-[20px]`}
            autoFocus
            maxLength={120}
          />
          <button className={btn.primary} disabled={pending}>
            {t("Guardar")}
          </button>
          <button type="button" onClick={() => setEditing(false)} className={btn.ghost}>
            {t("Cancelar")}
          </button>
        </form>
      ) : (
        <>
          <h1 className="font-display text-[34px] font-bold tracking-tight">{name}</h1>
          <button onClick={() => setEditing(true)} className={btn.ghost} aria-label={t("Cambiar nombre")}>
            <Pencil className="h-4 w-4" />
          </button>
        </>
      )}
      <button onClick={() => dialog.current?.showModal()} className={`${btn.danger} ml-auto`}>
        <Trash2 className="h-5 w-5" /> {t("Eliminar")}
      </button>
      <dialog
        ref={dialog}
        className="m-auto w-[min(420px,calc(100%-32px))] rounded-xl border border-ln2 bg-s1 p-6 text-fg backdrop:bg-black/60"
      >
        <h2 className="font-display text-2xl font-bold">{t("¿Eliminar la composición?")}</h2>
        <p className="mt-2 text-fg2">{t("Se borra solo la composición. Los artículos siguen en tu colección.")}</p>
        <div className="mt-6 flex justify-end gap-2">
          <button onClick={() => dialog.current?.close()} className={btn.secondary}>
            {t("Cancelar")}
          </button>
          <button onClick={() => start(() => deleteComposition(id))} disabled={pending} className={btn.danger}>
            {t("Sí, eliminar")}
          </button>
        </div>
      </dialog>
    </div>
  );
}

export function Train({ id, members, available }: { id: string; members: Member[]; available: Candidate[] }) {
  const t = useT();
  const [list, setList] = useOptimistic(members);
  const [pending, start] = useTransition();

  const move = (from: number, to: number) => {
    if (to < 0 || to >= list.length) return;
    const next = [...list];
    const [m] = next.splice(from, 1);
    next.splice(to, 0, m);
    start(async () => {
      addTransitionType("reorder");
      setList(next);
      await reorderComposition(
        id,
        next.map((x) => x.id),
      );
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="overflow-x-auto rounded-xl border border-ln bg-s1 p-4">
        {list.length === 0 ? (
          <p className="py-8 text-center text-fg3">{t("Añade la locomotora y los coches de este tren.")}</p>
        ) : (
          <ol className="flex min-w-max items-end gap-1.5" aria-label={t("Orden del tren, de cabeza a cola")}>
            {list.map((m, i) => (
              <ListItemMotion key={m.id} type="reorder">
                <li className="w-[180px] flex-none">
                  <Link
                    href={`/coleccion/${m.id}`}
                    className="block overflow-hidden rounded-lg border border-ln hover:border-ln2"
                  >
                    <div className="relative aspect-[16/9]">
                      <PhotoBox src={m.cover} alt={m.name} kind={m.kind} />
                      <span className="absolute left-1.5 top-1.5 rounded bg-bg/80 px-1.5 font-mono text-[14px]">
                        {i + 1}
                      </span>
                      {m.sold && (
                        <span className="absolute right-1.5 top-1.5 rounded bg-red2 px-1.5 text-[14px] text-red">
                          {t("Vendido")}
                        </span>
                      )}
                    </div>
                  </Link>
                  <p className="mt-1.5 truncate text-[17px] font-semibold">{m.name}</p>
                  <p className="flex items-center gap-1.5 truncate font-mono text-[14px] text-fg3">
                    <ScaleBadge scale={m.scale} /> {m.ref}
                  </p>
                  <div className="mt-1.5 flex gap-1">
                    <button
                      onClick={() => move(i, i - 1)}
                      disabled={i === 0 || pending}
                      aria-label={t("Mover {name} hacia la cabeza", { name: m.name })}
                      className="flex h-9 flex-1 items-center justify-center rounded-md border border-ln2 text-fg2 hover:text-fg disabled:opacity-30"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => move(i, i + 1)}
                      disabled={i === list.length - 1 || pending}
                      aria-label={t("Mover {name} hacia la cola", { name: m.name })}
                      className="flex h-9 flex-1 items-center justify-center rounded-md border border-ln2 text-fg2 hover:text-fg disabled:opacity-30"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() =>
                        start(async () => {
                          addTransitionType("reorder");
                          setList(list.filter((x) => x.id !== m.id));
                          await removeFromComposition(id, m.id);
                        })
                      }
                      disabled={pending}
                      aria-label={t("Quitar {name} del tren", { name: m.name })}
                      className="flex h-9 w-9 items-center justify-center rounded-md border border-ln2 text-fg3 hover:text-red"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              </ListItemMotion>
            ))}
          </ol>
        )}
        <div
          className="mt-3 h-1.5 rounded-full bg-[repeating-linear-gradient(90deg,var(--rail)_0_6px,transparent_6px_12px)]"
          aria-hidden
        />
      </div>

      <PiecePicker compositionId={id} available={available} />
    </div>
  );
}

const KIND_FILTERS: { id: "" | Kind; label: string }[] = [
  { id: "", label: msg("Todos") },
  ...KINDS.map((k) => ({ id: k.id, label: k.label })),
];

/**
 * Picks pieces to add to the train. A window with a photo of each one, because by the
 * name alone it's easy to mix up two coaches of the same series. Stays open so a whole
 * train can be added in one go.
 */
function PiecePicker({ compositionId, available }: { compositionId: string; available: Candidate[] }) {
  const t = useT();
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<"" | Kind>("");
  const [added, setAdded] = useState<string[]>([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [, start] = useTransition();

  const q = query.trim().toLowerCase();
  const shown = available.filter(
    (a) => (!kind || a.kind === kind) && (!q || `${a.name} ${a.ref} ${a.scale}`.toLowerCase().includes(q)),
  );
  // Only offer the type filters that would show something.
  const kinds = KIND_FILTERS.filter((k) => !k.id || available.some((a) => a.kind === k.id));

  const add = (piece: Candidate) => {
    setBusy(piece.id);
    setError("");
    start(async () => {
      addTransitionType("reorder");
      const res = await addToComposition(compositionId, piece.id).catch(() => ({ error: t("Sin conexión.") }));
      if (res?.error) setError(res.error);
      else setAdded((list) => [...list, piece.id]);
      setBusy("");
    });
  };

  return (
    <>
      <button
        onClick={() => {
          setAdded([]);
          dialog.current?.showModal();
        }}
        disabled={available.length === 0}
        className={`${btn.primary} self-start`}
      >
        <Plus className="h-5 w-5" />{" "}
        {available.length ? t("Añadir artículo a la composición") : t("No quedan artículos por añadir")}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="picker-title"
        className="m-auto max-h-[min(860px,calc(100dvh-32px))] w-[min(760px,calc(100%-24px))] flex-col rounded-2xl border border-ln2 bg-s1 p-0 text-fg backdrop:bg-black/60 open:flex"
      >
        <div className="flex flex-col gap-3 border-b border-ln p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 id="picker-title" className="font-display text-2xl font-bold">
              {t("Añadir artículo a la composición")}
            </h2>
            <button onClick={() => dialog.current?.close()} className={`${btn.secondary} h-11 min-h-11 px-4`}>
              {t("Listo")}
            </button>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-fg3" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("Buscar por nombre o referencia")}
              aria-label={t("Buscar artículo")}
              className={`${field} pl-11`}
            />
          </div>
          {kinds.length > 2 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label={t("Tipo de artículo")}>
              {kinds.map((k) => (
                <button
                  key={k.id}
                  onClick={() => setKind(k.id)}
                  aria-pressed={kind === k.id}
                  className={`press h-10 rounded-full border px-4 text-[16px] ${
                    kind === k.id ? "border-amb bg-amb2 text-ambtx" : "border-ln2 bg-s3 text-fg2 hover:text-fg"
                  }`}
                >
                  {t(k.label)}
                </button>
              ))}
            </div>
          )}
          {error && (
            <p role="alert" className="text-red">
              {error}
            </p>
          )}
        </div>

        <ul className="flex flex-col gap-2 overflow-y-auto p-4">
          {shown.length === 0 && <li className="px-2 py-8 text-center text-fg3">{t("Ningún artículo coincide.")}</li>}
          {shown.map((a) => {
            const done = added.includes(a.id);
            return (
              <li key={a.id}>
                <button
                  onClick={() => add(a)}
                  disabled={done || busy === a.id}
                  className={`press flex w-full items-center gap-4 rounded-xl border p-2.5 pr-4 text-left ${
                    done ? "border-grn/40 bg-grn2" : "border-ln bg-s3 hover:border-amb"
                  }`}
                >
                  <span className="h-[72px] w-[108px] flex-none overflow-hidden rounded-lg border border-ln">
                    <PhotoBox src={a.cover} alt="" kind={a.kind} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[18px] font-semibold leading-snug">{a.name}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-2 text-[16px] text-fg3">
                      <ScaleBadge scale={a.scale} />
                      <span className="font-mono">{a.ref}</span>
                    </span>
                  </span>
                  <span
                    className={`flex flex-none items-center gap-1.5 text-[16px] font-semibold ${done ? "text-grn" : "text-ambtx"}`}
                  >
                    {done ? (
                      <>
                        <Check className="h-5 w-5" /> {t("Añadido")}
                      </>
                    ) : busy === a.id ? (
                      t("Añadiendo…")
                    ) : (
                      <>
                        <Plus className="h-5 w-5" /> {t("Añadir")}
                      </>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </dialog>
    </>
  );
}
