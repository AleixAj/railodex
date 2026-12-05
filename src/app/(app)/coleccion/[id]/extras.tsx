"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { FileText, Handshake, ImageIcon, Paperclip, Trash2, Undo2, X } from "lucide-react";
import { todayISO } from "@/lib/dates";
import { shortDate } from "@/lib/format";
import { DOC_BUCKET, DOC_TYPES, MAX_DOC_BYTES, fileSize } from "@/lib/documents";
import type { ItemDocument, ItemLoan } from "@/lib/types";
import { Card, SectionTitle, btn, field, Label } from "@/components/ui";
import { DEMO_UPLOAD_NOTE, useIsDemo } from "@/components/demo-context";
import { deleteDocument, deleteLoan, lendItem, returnItem, saveDocument, type LoanState } from "./extra-actions";
import { DateField } from "@/components/date-field";
import { useT } from "@/lib/i18n/client";

// ─── Loans ───────────────────────────────────────────────────

function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);
}

export function LoanCard({ itemId, loans }: { itemId: string; loans: ItemLoan[] }) {
  const t = useT();
  const { locale } = t;
  const open = loans.find((l) => !l.returned_on);
  const past = loans.filter((l) => l.returned_on);
  const [showForm, setShowForm] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [state, action, saving] = useActionState<LoanState, FormData>(async (prev, fd) => {
    const res = await lendItem(itemId, prev, fd);
    if (res.ok) setShowForm(false);
    return res;
  }, {});

  const today = todayISO();
  const late = open?.due_on ? daysBetween(open.due_on, today) : 0;

  return (
    <Card className="p-5">
      <SectionTitle
        aside={
          !open &&
          !showForm && (
            <button onClick={() => setShowForm(true)} className={`${btn.secondary} h-10`}>
              <Handshake className="h-5 w-5" /> {t("Prestar")}
            </button>
          )
        }
      >
        {t("Préstamo")}
      </SectionTitle>

      {open ? (
        <div
          className={`mt-3 rounded-xl border p-4 ${late > 0 ? "border-red/50 bg-red2" : "border-amb/40 bg-amb2"}`}
          role={late > 0 ? "alert" : undefined}
        >
          <p className="text-[19px] font-semibold">{t("Lo tiene {who}", { who: open.borrower })}</p>
          <p className="mt-1 text-fg2">
            {t("Desde el {date}", { date: shortDate(open.lent_on, locale) })}
            {open.due_on && <> · {t("lo devuelve el {date}", { date: shortDate(open.due_on, locale) })}</>}
          </p>
          {late > 0 && (
            <p className="mt-1 font-semibold text-red">
              {late === 1
                ? t("Se ha pasado la fecha: 1 día de retraso.")
                : t("Se ha pasado la fecha: {n} días de retraso.", { n: late })}
            </p>
          )}
          {open.contact && (
            <p className="mt-1 text-fg2">
              {t("Contacto:")} {open.contact}
            </p>
          )}
          {open.notes && <p className="mt-1 text-fg2">{open.notes}</p>}
          {error && <p className="mt-2 text-red">{error}</p>}
          <button
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await returnItem(itemId, open.id);
                setError(res.error ?? "");
              })
            }
            className={`${btn.primary} mt-3`}
          >
            <Undo2 className="h-5 w-5" /> {pending ? t("Guardando…") : t("Ya me lo ha devuelto")}
          </button>
        </div>
      ) : showForm ? (
        <form action={action} className="appear mt-3 flex flex-col gap-3 rounded-xl border border-ln bg-s3 p-4">
          <div className="flex items-center justify-between">
            <span className="font-semibold">{t("Prestar este artículo")}</span>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              aria-label={t("Cerrar")}
              className="rounded p-1 text-fg3 hover:text-fg"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div>
            <Label htmlFor="loan-who">{t("¿A quién?")}</Label>
            <input
              id="loan-who"
              name="borrower"
              required
              maxLength={120}
              defaultValue={state.values?.borrower}
              className={field}
              placeholder={t("p. ej. Juan, del club")}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="loan-from">{t("Fecha del préstamo")}</Label>
              <DateField
                id="loan-from"
                name="lent_on"
                clearable={false}
                defaultValue={state.values?.lent_on ?? today}
              />
            </div>
            <div>
              <Label htmlFor="loan-due" hint={t("opcional")}>
                {t("Te lo devuelve el")}
              </Label>
              <DateField id="loan-due" name="due_on" defaultValue={state.values?.due_on} />
            </div>
          </div>
          <div>
            <Label htmlFor="loan-contact" hint={t("opcional")}>
              {t("Teléfono o email")}
            </Label>
            <input
              id="loan-contact"
              name="contact"
              maxLength={200}
              defaultValue={state.values?.contact}
              className={field}
            />
          </div>
          <div>
            <Label htmlFor="loan-notes" hint={t("opcional")}>
              {t("Notas")}
            </Label>
            <input
              id="loan-notes"
              name="notes"
              maxLength={1000}
              defaultValue={state.values?.notes}
              className={field}
              placeholder={t("p. ej. Para la exposición de Navidad")}
            />
          </div>
          {state.error && <p className="text-red">{state.error}</p>}
          <button className={btn.primary} disabled={saving}>
            {saving ? t("Guardando…") : t("Guardar préstamo")}
          </button>
        </form>
      ) : (
        <p className="mt-3 text-[17px] text-fg3">
          {t("Si lo prestas a alguien, apúntalo aquí. Te avisaremos si se pasa la fecha de devolución.")}
        </p>
      )}

      {past.length > 0 && (
        <details className="mt-4">
          <summary className="cursor-pointer text-[17px] text-fg2">
            {t("Préstamos anteriores ({n})", { n: past.length })}
          </summary>
          <ul className="mt-2 flex flex-col divide-y divide-ln">
            {past.map((l) => (
              <li key={l.id} className="flex items-center gap-3 py-2 text-[17px]">
                <span className="flex-1">
                  {l.borrower}
                  <span className="block text-[16px] text-fg3">
                    {shortDate(l.lent_on, locale)} → {shortDate(l.returned_on, locale)}
                  </span>
                </span>
                <button
                  onClick={() => start(() => deleteLoan(itemId, l.id))}
                  aria-label={t("Borrar el préstamo a {who}", { who: l.borrower })}
                  className="flex h-10 w-10 items-center justify-center rounded-lg text-fg3 hover:bg-s2 hover:text-red"
                >
                  <Trash2 className="h-5 w-5" />
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </Card>
  );
}

// ─── Documents ───────────────────────────────────────────────

export function DocumentsCard({
  itemId,
  userId,
  documents,
}: {
  itemId: string;
  userId: string;
  documents: ItemDocument[];
}) {
  const t = useT();
  const isDemo = useIsDemo();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [, start] = useTransition();

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setError("");
    // Loaded on first upload: the browser Supabase client is too heavy to ship with every item page.
    let supabase;
    try {
      supabase = (await import("@/lib/supabase/client")).createClient();
    } catch {
      setError(t("No se ha podido subir «{file}».", { file: files[0].name }));
      return;
    }
    for (const file of Array.from(files)) {
      const type = DOC_TYPES.find((t) => t.mime === file.type);
      if (!type) {
        setError(t("«{file}» no es un PDF ni una foto.", { file: file.name }));
        continue;
      }
      if (file.size > MAX_DOC_BYTES) {
        setError(t("«{file}» pesa más de 10 MB.", { file: file.name }));
        continue;
      }
      setBusy(t("Subiendo «{file}»…", { file: file.name }));
      const path = `${userId}/${itemId}/${crypto.randomUUID()}.${type.ext}`;
      const { error: upErr } = await supabase.storage.from(DOC_BUCKET).upload(path, file, { contentType: file.type });
      if (upErr) {
        setError(t("No se ha podido subir «{file}».", { file: file.name }));
        continue;
      }
      const name = file.name.replace(/\.[^.]+$/, "");
      const res = await saveDocument(itemId, { path, name, mime: file.type, size: file.size });
      if (res.error) setError(res.error);
    }
    setBusy("");
    if (input.current) input.current.value = "";
  }

  return (
    <Card className="p-5">
      <SectionTitle
        aside={
          isDemo ? undefined : (
            <button onClick={() => input.current?.click()} disabled={Boolean(busy)} className={`${btn.secondary} h-10`}>
              <Paperclip className="h-5 w-5" /> {t("Añadir")}
            </button>
          )
        }
      >
        {t("Documentos")}
      </SectionTitle>
      <input
        ref={input}
        type="file"
        multiple
        accept={DOC_TYPES.map((t) => t.mime).join(",")}
        onChange={(e) => upload(e.target.files)}
        className="sr-only"
        aria-label={t("Elegir documentos")}
        tabIndex={-1}
      />
      {busy && (
        <p role="status" className="mt-3 text-ambtx">
          {busy}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-red">
          {error}
        </p>
      )}
      {documents.length === 0 ? (
        <p className="mt-3 text-[17px] text-fg3">
          {isDemo && <>{t(DEMO_UPLOAD_NOTE)} </>}
          {t(
            "Guarda aquí las instrucciones en PDF, la factura o el certificado. Hasta 10 por artículo, 10 MB cada uno.",
          )}
        </p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2">
          {documents.map((d) => {
            const Icon = d.mime === "application/pdf" ? FileText : ImageIcon;
            return (
              <li key={d.id} className="flex items-center gap-2 rounded-xl border border-ln bg-s3 pr-1">
                <a
                  href={`/documento/${d.id}`}
                  target="_blank"
                  rel="noopener"
                  className="flex min-h-12 flex-1 items-center gap-3 px-3 py-2 hover:text-ambtx"
                >
                  <Icon className="h-6 w-6 flex-none text-fg3" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{d.name}</span>
                    <span className="block text-[15px] text-fg3">
                      {d.mime === "application/pdf" ? "PDF" : t("Imagen")} · {fileSize(d.size_bytes)}
                    </span>
                  </span>
                </a>
                <button
                  onClick={() => {
                    if (confirm(t("¿Borrar «{name}»?", { name: d.name }))) start(() => deleteDocument(itemId, d.id));
                  }}
                  aria-label={t("Borrar {name}", { name: d.name })}
                  className="flex h-11 w-11 items-center justify-center rounded-lg text-fg3 hover:bg-s2 hover:text-red"
                >
                  <Trash2 className="h-5 w-5" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
