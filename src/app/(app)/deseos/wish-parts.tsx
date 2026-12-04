"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { Check, ClipboardCopy, PackageCheck, Pencil, Plus, Trash2 } from "lucide-react";
import { KINDS, MANUFACTURERS, RAILWAYS, SCALES } from "@/lib/catalog";
import { btn, field, Label } from "@/components/ui";
import { ComboBox, SelectBox } from "@/components/listbox";
import { deleteWish, saveWish, wishToCollection, type WishState } from "./actions";
import { useT } from "@/lib/i18n/client";
import { usePricesShown } from "@/components/prices-context";

export type Wish = {
  id: string;
  name: string;
  kind: string | null;
  manufacturer: string | null;
  catalog_ref: string | null;
  scale: string | null;
  railway: string | null;
  priority: number;
  target_price: number | null;
  shop: string | null;
  url: string | null;
  status: "deseo" | "reservada";
  deposit: number | null;
  expected_date: string | null;
  notes: string | null;
};

export function WishDialog({ wish, trigger }: { wish?: Wish; trigger: "nuevo" | "editar" }) {
  const t = useT();
  const showPrices = usePricesShown();
  const dialog = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState<"deseo" | "reservada">(wish?.status ?? "deseo");
  const [state, action, pending] = useActionState<WishState, FormData>(async (prev, fd) => {
    const res = await saveWish(prev, fd);
    if (res.ok) {
      dialog.current?.close();
      if (!wish) setStatus("deseo");
    }
    return res;
  }, {});
  // What each field starts with: what was just typed if saving failed, otherwise the saved wish.
  const initial = (key: keyof Wish) => state.values?.[key] ?? (wish?.[key] == null ? "" : String(wish[key]));

  return (
    <>
      {trigger === "nuevo" ? (
        <button onClick={() => dialog.current?.showModal()} className={btn.primary}>
          <Plus className="h-5 w-5" /> {t("Añadir deseo")}
        </button>
      ) : (
        <button
          onClick={() => dialog.current?.showModal()}
          className="rounded-md p-2 text-fg3 hover:bg-s2 hover:text-fg"
          aria-label={t("Editar {name}", { name: wish?.name ?? "" })}
        >
          <Pencil className="h-4 w-4" />
        </button>
      )}
      <dialog
        ref={dialog}
        className="m-auto max-h-[90dvh] w-[min(640px,calc(100%-24px))] overflow-y-auto rounded-xl border border-ln2 bg-s1 p-5 text-fg backdrop:bg-black/60 sm:p-6"
      >
        <form action={action} className="flex flex-col gap-4">
          <h2 className="font-display text-2xl font-bold">{wish ? t("Editar deseo") : t("Nuevo deseo")}</h2>
          {wish && <input type="hidden" name="id" value={wish.id} />}
          <div>
            <Label htmlFor="w-name" hint={t("obligatorio")}>
              {t("¿Qué artículo quieres?")}
            </Label>
            <input
              id="w-name"
              name="name"
              required
              defaultValue={initial("name")}
              className={field}
              placeholder={t("p. ej. RENFE 333.3 «Faraona»")}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="w-mf">{t("Fabricante")}</Label>
              <ComboBox
                id="w-mf"
                name="manufacturer"
                defaultValue={initial("manufacturer")}
                options={MANUFACTURERS.map((m) => ({ value: m, label: t(m), last: m === "Otro" }))}
              />
            </div>
            <div>
              <Label htmlFor="w-ref">{t("Referencia")}</Label>
              <input
                id="w-ref"
                name="catalog_ref"
                defaultValue={initial("catalog_ref")}
                className={`${field} font-mono`}
              />
            </div>
            <div>
              <Label htmlFor="w-kind">{t("Tipo")}</Label>
              <SelectBox
                id="w-kind"
                name="kind"
                defaultValue={initial("kind")}
                placeholder={t("Sin indicar")}
                options={KINDS.map((k) => ({ value: k.id, label: t(k.label) }))}
              />
            </div>
            <div>
              <Label htmlFor="w-scale">{t("Escala")}</Label>
              <SelectBox
                id="w-scale"
                name="scale"
                defaultValue={initial("scale")}
                placeholder={t("Sin indicar")}
                sort={false}
                options={SCALES.map((s) => ({ value: s.id, label: `${s.label} · ${s.ratio}` }))}
              />
            </div>
            <div>
              <Label htmlFor="w-rw">{t("Compañía")}</Label>
              <ComboBox
                id="w-rw"
                name="railway"
                defaultValue={initial("railway")}
                options={RAILWAYS.map((r) => ({ value: r, label: t(r), last: r === "Otra" }))}
              />
            </div>
            <div>
              <Label htmlFor="w-prio">{t("Prioridad")}</Label>
              {/* High → low reads better than alphabetical here. */}
              <SelectBox
                id="w-prio"
                name="priority"
                defaultValue={initial("priority") || "2"}
                sort={false}
                options={[
                  { value: "1", label: t("Alta") },
                  { value: "2", label: t("Media") },
                  { value: "3", label: t("Baja") },
                ]}
              />
            </div>
            {showPrices ? (
              <div>
                <Label htmlFor="w-price">{t("Precio objetivo (€)")}</Label>
                <input
                  id="w-price"
                  name="target_price"
                  inputMode="decimal"
                  defaultValue={initial("target_price")}
                  className={field}
                />
              </div>
            ) : (
              // Hidden, but sent as it was so saving doesn't wipe the price.
              <input type="hidden" name="target_price" value={initial("target_price")} />
            )}
            <div>
              <Label htmlFor="w-shop">{t("Tienda")}</Label>
              <input id="w-shop" name="shop" defaultValue={initial("shop")} className={field} />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="w-url">{t("Enlace")}</Label>
              <input
                id="w-url"
                name="url"
                type="url"
                defaultValue={initial("url")}
                className={field}
                placeholder="https://…"
              />
            </div>
          </div>

          <div>
            <Label>{t("Estado")}</Label>
            <input type="hidden" name="status" value={status} />
            <div className="flex gap-2" role="radiogroup">
              {(["deseo", "reservada"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={status === s}
                  onClick={() => setStatus(s)}
                  className={`h-10 rounded-full border px-3.5 text-[17px] ${status === s ? "border-amb bg-amb2 text-ambtx" : "border-ln2 bg-s3 text-fg2"}`}
                >
                  {s === "deseo" ? t("Lo quiero") : t("Reserva de compra")}
                </button>
              ))}
            </div>
          </div>
          {status === "reservada" && (
            <div className={`grid gap-3 ${showPrices ? "sm:grid-cols-2" : ""}`}>
              {showPrices ? (
                <div>
                  <Label htmlFor="w-dep">{t("Señal pagada (€)")}</Label>
                  <input
                    id="w-dep"
                    name="deposit"
                    inputMode="decimal"
                    defaultValue={initial("deposit")}
                    className={field}
                  />
                </div>
              ) : (
                <input type="hidden" name="deposit" value={initial("deposit")} />
              )}
              <div>
                <Label htmlFor="w-date">{t("Llegada prevista")}</Label>
                <input
                  id="w-date"
                  name="expected_date"
                  type="date"
                  defaultValue={initial("expected_date")}
                  className={field}
                />
              </div>
            </div>
          )}
          <div>
            <Label htmlFor="w-notes">{t("Notas")}</Label>
            <input id="w-notes" name="notes" defaultValue={initial("notes")} className={field} />
          </div>

          {state.error && (
            <p role="alert" className="text-red">
              {state.error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => dialog.current?.close()} className={btn.secondary}>
              {t("Cancelar")}
            </button>
            <button className={btn.primary} disabled={pending}>
              {pending ? t("Guardando…") : t("Guardar")}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

export function WishActions({ wish }: { wish: Wish }) {
  const t = useT();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-1">
        <button
          onClick={() =>
            start(async () => {
              const r = await wishToCollection(wish.id);
              if (r?.error) setError(r.error);
            })
          }
          disabled={pending}
          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-grn/40 bg-grn2 px-2.5 text-[16px] font-medium text-grn hover:brightness-110"
          title={t("Pasar a la colección")}
        >
          <PackageCheck className="h-4 w-4" /> <span className="hidden sm:inline">{t("Ya lo tengo")}</span>
        </button>
        <WishDialog wish={wish} trigger="editar" />
        <button
          onClick={() => start(() => deleteWish(wish.id))}
          disabled={pending}
          aria-label={t("Borrar {name}", { name: wish.name })}
          className="rounded-md p-2 text-fg3 hover:bg-s2 hover:text-red"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
      {error && <p className="max-w-[260px] text-right text-[15px] text-red">{error}</p>}
    </div>
  );
}

/** Copies the list as plain text, handy for a swap meet or to send to someone. */
export function CopyListButton({ text }: { text: string }) {
  const t = useT();
  const [done, setDone] = useState(false);
  return (
    <button
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        } catch {
          setDone(false);
        }
      }}
      className={btn.secondary}
    >
      {done ? <Check className="h-5 w-5 text-grn" /> : <ClipboardCopy className="h-5 w-5" />}
      {done ? t("Copiada") : t("Copiar lista")}
    </button>
  );
}
