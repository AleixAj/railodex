"use client";

import { useActionState, useOptimistic, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Check, ChevronLeft, ChevronRight, Plus, TrainTrack, Trash2, X } from "lucide-react";
import { addToComposition } from "@/app/(app)/composiciones/actions";
import { EVENT_KINDS, STATUSES } from "@/lib/catalog";
import { todayISO } from "@/lib/dates";
import type { Kind } from "@/lib/catalog";
import { PhotoBox, btn, field, Label } from "@/components/ui";
import { SelectBox } from "@/components/listbox";
import { addEvent, deleteEvent, deleteItem, setStatus, type EventState } from "./actions";
import { DateField } from "@/components/date-field";
import { useT } from "@/lib/i18n/client";

type GalleryPhoto = { full: string; thumb: string };

export function Gallery({ photos, name, kind }: { photos: GalleryPhoto[]; name: string; kind: Kind }) {
  const t = useT();
  const [i, setI] = useState(0);
  const n = photos.length;
  return (
    <div className="flex flex-col gap-2">
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-ln bg-s1">
        <PhotoBox
          key={photos[i]?.full ?? "none"}
          src={photos[i]?.full}
          alt={t("{name}, foto {n}", { name, n: i + 1 })}
          kind={kind}
          priority
          className={n > 1 ? "photo-fade" : ""}
        />
        {n > 1 && (
          <>
            <button
              onClick={() => setI((i - 1 + n) % n)}
              aria-label={t("Foto anterior")}
              className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-ln2 bg-bg/80 backdrop-blur"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              onClick={() => setI((i + 1) % n)}
              aria-label={t("Foto siguiente")}
              className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-ln2 bg-bg/80 backdrop-blur"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <span className="absolute bottom-3 right-3 rounded-md bg-bg/80 px-2 py-0.5 font-mono text-[15px]">
              {i + 1} / {n}
            </span>
          </>
        )}
        {n === 0 && (
          <span className="absolute bottom-3 left-3 font-mono text-[14px] tracking-[0.06em] text-fg3">
            {t("SIN FOTOS · AÑÁDELAS AL EDITAR")}
          </span>
        )}
      </div>
      {n > 1 && (
        <div className="grid grid-cols-5 gap-2">
          {photos.map((p, idx) => (
            <button
              key={p.thumb}
              onClick={() => setI(idx)}
              aria-label={t("Ver foto {n}", { n: idx + 1 })}
              className={`aspect-[4/3] overflow-hidden rounded-lg border ${idx === i ? "border-amb" : "border-ln"}`}
            >
              <PhotoBox src={p.thumb} alt="" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function StatusSelect({ itemId, status }: { itemId: string; status: string }) {
  const t = useT();
  // Shows the new value straight away; the server catches up in the background.
  const [shown, setShown] = useOptimistic(status);
  const [, start] = useTransition();
  return (
    <SelectBox
      ariaLabel={t("Estado del artículo")}
      value={shown}
      onChange={(next) =>
        start(async () => {
          setShown(next);
          await setStatus(itemId, next);
        })
      }
      align="right"
      className="h-9 rounded-lg border border-ln2 bg-s1 px-2.5 text-[16px] hover:border-fg3 focus:border-amb focus:outline-none"
      options={STATUSES.map((s) => ({ value: s.id, label: t(s.label) }))}
    />
  );
}

export function DeleteItemButton({ itemId, name }: { itemId: string; name: string }) {
  const t = useT();
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <>
      <button onClick={() => dialog.current?.showModal()} className={`${btn.danger}`} title={t("Eliminar")}>
        <Trash2 className="h-5 w-5" /> <span>{t("Eliminar")}</span>
      </button>
      <dialog
        ref={dialog}
        className="m-auto w-[min(440px,calc(100%-32px))] rounded-xl border border-ln2 bg-s1 p-6 text-fg backdrop:bg-black/60"
      >
        <h2 className="font-display text-2xl font-bold">{t("¿Eliminar este artículo?")}</h2>
        <p className="mt-2 text-fg2">
          {t(
            "{name} irá a la papelera con sus fotos y su historial. Podrás recuperarlo durante 30 días. Si lo has vendido, mejor cambia su estado a «Vendido».",
            { name },
          )}
        </p>
        {error && <p className="mt-3 text-red">{error}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <button onClick={() => dialog.current?.close()} className={btn.secondary}>
            {t("Cancelar")}
          </button>
          <button
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await deleteItem(itemId);
                if (res?.error) setError(res.error);
              })
            }
            className={btn.danger}
          >
            {pending ? t("Eliminando…") : t("Sí, eliminar")}
          </button>
        </div>
      </dialog>
    </>
  );
}

export function AddEventForm({ itemId, showPrices }: { itemId: string; showPrices: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<EventState, FormData>(async (prev, formData) => {
    const res = await addEvent(itemId, prev, formData);
    if (res.ok) setOpen(false);
    return res;
  }, {});

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className={`${btn.secondary} h-10 text-[17px]`}>
        <Plus className="h-4 w-4" /> {t("Añadir")}
      </button>
    );
  }
  return (
    <form action={action} className="appear mt-3 flex w-full flex-col gap-3 rounded-lg border border-ln bg-s3 p-3">
      <div className="flex items-center justify-between">
        <span className="font-semibold">{t("Nueva entrada")}</span>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label={t("Cerrar")}
          className="rounded p-1 text-fg3 hover:text-fg"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div>
        <Label htmlFor="ev-title">{t("¿Qué se ha hecho?")}</Label>
        <input
          id="ev-title"
          name="title"
          required
          maxLength={200}
          defaultValue={state.values?.title}
          className={field}
          placeholder={t("p. ej. Limpieza de ruedas y engrase")}
        />
      </div>
      <div className={`grid gap-2 ${showPrices ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
        <div>
          <Label htmlFor="ev-kind">{t("Tipo")}</Label>
          <SelectBox
            id="ev-kind"
            name="kind"
            defaultValue={state.values?.kind ?? EVENT_KINDS[0].id}
            options={EVENT_KINDS.map((k) => ({ value: k.id, label: t(k.label), last: k.id === "otro" }))}
          />
        </div>
        <div>
          <Label htmlFor="ev-date">{t("Fecha")}</Label>
          <DateField
            id="ev-date"
            name="happened_on"
            clearable={false}
            defaultValue={state.values?.happened_on ?? todayISO()}
          />
        </div>
        {showPrices && (
          <div>
            <Label htmlFor="ev-cost">{t("Coste €")}</Label>
            <input
              id="ev-cost"
              name="cost"
              inputMode="decimal"
              defaultValue={state.values?.cost}
              className={field}
              placeholder="0"
            />
          </div>
        )}
      </div>
      <div>
        <Label htmlFor="ev-notes">{t("Notas")}</Label>
        <input
          id="ev-notes"
          name="notes"
          defaultValue={state.values?.notes}
          className={field}
          placeholder={t("Opcional")}
        />
      </div>
      {state.error && <p className="text-red">{state.error}</p>}
      <button className={btn.primary} disabled={pending}>
        {pending ? t("Guardando…") : t("Guardar")}
      </button>
    </form>
  );
}

/** Lists your trains and adds this piece to the end of the one you pick. */
export function CompositionPicker({
  itemId,
  compositions,
}: {
  itemId: string;
  compositions: { id: string; name: string; member: boolean }[];
}) {
  const t = useT();
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, start] = useTransition();
  const [added, setAdded] = useState<string[]>([]);
  const [addError, setAddError] = useState("");

  return (
    <>
      <button
        onClick={() => dialog.current?.showModal()}
        className={`${btn.secondary}`}
        title={t("Añadir a composición")}
      >
        <TrainTrack className="h-5 w-5" /> <span className="sm:hidden">{t("Composición")}</span>
        <span className="hidden sm:inline">{t("Añadir a composición")}</span>
      </button>
      <dialog
        ref={dialog}
        className="m-auto w-[min(420px,calc(100%-32px))] rounded-xl border border-ln2 bg-s1 p-5 text-fg backdrop:bg-black/60"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">{t("Añadir a composición")}</h2>
          <button
            onClick={() => dialog.current?.close()}
            aria-label={t("Cerrar")}
            className="rounded p-1 text-fg3 hover:text-fg"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {compositions.length === 0 ? (
          <p className="mt-3 text-fg2">
            {t("Aún no tienes composiciones.")}{" "}
            <Link href="/composiciones" className="text-ambtx underline">
              {t("Crea una")}
            </Link>
            .
          </p>
        ) : (
          <ul className="mt-3 flex flex-col gap-1.5">
            {addError && (
              <li role="alert" className="text-red">
                {addError}
              </li>
            )}
            {compositions.map((c) => {
              const inside = c.member || added.includes(c.id);
              return (
                <li
                  key={c.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-ln px-3 py-2"
                >
                  <Link href={`/composiciones/${c.id}`} className="truncate hover:text-ambtx">
                    {c.name}
                  </Link>
                  {inside ? (
                    <span className="flex items-center gap-1 text-[16px] text-grn">
                      <Check className="h-4 w-4" /> {t("Dentro")}
                    </span>
                  ) : (
                    <button
                      disabled={pending}
                      onClick={() =>
                        start(async () => {
                          setAddError("");
                          const res = await addToComposition(c.id, itemId).catch(() => ({ error: t("Sin conexión.") }));
                          if (res.error) setAddError(res.error);
                          else setAdded((a) => [...a, c.id]);
                        })
                      }
                      className="rounded-md border border-ln2 px-2.5 py-1 text-[16px] hover:border-amb hover:text-ambtx"
                    >
                      {t("Añadir")}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </dialog>
    </>
  );
}

export function DeleteEventButton({ itemId, eventId }: { itemId: string; eventId: string }) {
  const t = useT();
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      onClick={() => start(() => deleteEvent(itemId, eventId))}
      aria-label={t("Borrar entrada")}
      className="rounded p-1.5 text-fg3 hover:bg-s2 hover:text-red"
    >
      <Trash2 className="h-4 w-4" />
    </button>
  );
}
