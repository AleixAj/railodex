"use client";

import { useActionState, useState, useTransition } from "react";
import { Gauge, Pencil, Plus, Timer, Trash2, TriangleAlert, X } from "lucide-react";
import { Card, SectionTitle, btn, field, Label } from "@/components/ui";
import { SelectBox } from "@/components/listbox";
import { DateField } from "@/components/date-field";
import { COMMON_CVS, cvLabel, type Cv } from "@/lib/cvs";
import { hoursText, SERVICE_HOURS } from "@/lib/runs";
import { shortDate } from "@/lib/format";
import { TIME_ZONE, todayISO } from "@/lib/dates";
import type { ItemRun } from "@/lib/types";
import { useT } from "@/lib/i18n/client";
import { addRun, deleteRun, saveCvs, type RunState } from "./use-actions";

// ─── Decoder CVs ─────────────────────────────────────────────

type Row = { cv: string; value: string; note: string };

export function CvCard({ itemId, cvs }: { itemId: string; cvs: Cv[] }) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");

  const open = () => {
    setRows(cvs.map((c) => ({ cv: String(c.cv), value: String(c.value), note: c.note ?? "" })));
    setError("");
    setEditing(true);
  };
  const setRow = (i: number, patch: Partial<Row>) =>
    setRows((r) => r.map((row, n) => (n === i ? { ...row, ...patch } : row)));
  const addCommon = (cv: string) => {
    if (!cv || rows.some((r) => r.cv === cv)) return;
    setRows((r) => [...r, { cv, value: "", note: "" }]);
  };

  const save = () => {
    const bad = rows.find((r) => {
      if (!r.cv && !r.value) return false;
      const cv = Number(r.cv);
      const v = Number(r.value);
      return !Number.isInteger(cv) || cv < 1 || cv > 1024 || r.value === "" || !Number.isInteger(v) || v < 0 || v > 255;
    });
    if (bad) {
      setError(t("Revisa los números: el CV va de 1 a 1024 y el valor de 0 a 255."));
      return;
    }
    const list = rows
      .filter((r) => r.cv && r.value !== "")
      .map((r) => ({ cv: Number(r.cv), value: Number(r.value), note: r.note.trim() || undefined }));
    start(async () => {
      const res = await saveCvs(itemId, list);
      if (res.error) setError(res.error);
      else setEditing(false);
    });
  };

  return (
    <Card className="p-5">
      <SectionTitle
        aside={
          !editing && (
            <button onClick={open} className={`${btn.secondary} h-10`}>
              {cvs.length ? <Pencil className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
              {cvs.length ? t("Editar") : t("Añadir")}
            </button>
          )
        }
      >
        {t("CVs del decoder")}
      </SectionTitle>

      {editing ? (
        <div className="appear mt-3 flex flex-col gap-3">
          {rows.length > 0 && (
            <div className="hidden grid-cols-[88px_88px_1fr_44px] gap-2 px-1 text-[15px] text-fg3 sm:grid">
              <span>CV</span>
              <span>{t("Valor")}</span>
              <span>{t("Para qué es")}</span>
            </div>
          )}
          {rows.map((r, i) => {
            const known = cvLabel(Number(r.cv));
            return (
              <div key={i} className="grid grid-cols-[1fr_1fr_44px] gap-2 sm:grid-cols-[88px_88px_1fr_44px]">
                <input
                  inputMode="numeric"
                  value={r.cv}
                  onChange={(e) => setRow(i, { cv: e.target.value.replace(/\D/g, "").slice(0, 4) })}
                  aria-label={t("Número de CV")}
                  placeholder="CV"
                  className={`${field} font-mono`}
                />
                <input
                  inputMode="numeric"
                  value={r.value}
                  onChange={(e) => setRow(i, { value: e.target.value.replace(/\D/g, "").slice(0, 3) })}
                  aria-label={t("Valor del CV {n}", { n: r.cv || "?" })}
                  placeholder="0–255"
                  className={`${field} font-mono`}
                />
                <button
                  onClick={() => setRows((rs) => rs.filter((_, n) => n !== i))}
                  aria-label={t("Quitar el CV {n}", { n: r.cv || "?" })}
                  className="flex h-12 w-11 items-center justify-center rounded-lg text-fg3 hover:bg-s2 hover:text-red sm:order-last"
                >
                  <X className="h-5 w-5" />
                </button>
                <input
                  value={r.note}
                  onChange={(e) => setRow(i, { note: e.target.value.slice(0, 80) })}
                  aria-label={t("Nota del CV {n}", { n: r.cv || "?" })}
                  placeholder={known ? t(known.label) : t("Nota (opcional)")}
                  className={`${field} col-span-3 sm:col-span-1`}
                />
              </div>
            );
          })}
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setRows((r) => [...r, { cv: "", value: "", note: "" }])} className={btn.secondary}>
              <Plus className="h-5 w-5" /> {t("Otro CV")}
            </button>
            <div className="min-w-[220px] flex-1">
              <SelectBox
                ariaLabel={t("Añadir un CV común")}
                placeholder={t("Añadir un CV común…")}
                value=""
                onChange={addCommon}
                sort={false}
                options={COMMON_CVS.filter((c) => !rows.some((r) => r.cv === String(c.cv))).map((c) => ({
                  value: String(c.cv),
                  label: `CV ${c.cv} · ${t(c.label)}`,
                }))}
              />
            </div>
          </div>
          {error && (
            <p role="alert" className="text-red">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <button onClick={save} disabled={pending} className={btn.primary}>
              {pending ? t("Guardando…") : t("Guardar")}
            </button>
            <button onClick={() => setEditing(false)} className={btn.secondary}>
              {t("Cancelar")}
            </button>
          </div>
        </div>
      ) : cvs.length === 0 ? (
        <p className="mt-3 text-[17px] text-fg3">
          {t(
            "Apunta aquí los ajustes que has cambiado en el decoder (aceleración, velocidad máxima…). Si un día lo reinicias, sabrás cómo dejarlo igual.",
          )}
        </p>
      ) : (
        <dl className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {cvs.map((c) => {
            const known = cvLabel(c.cv);
            return (
              <div key={c.cv} className="flex items-start gap-3 rounded-lg border border-ln bg-s3 px-3 py-2.5">
                <dt className="w-16 flex-none font-mono font-semibold text-ambtx">CV {c.cv}</dt>
                <dd className="min-w-0 flex-1">
                  <span className="font-mono text-[19px] font-semibold">{c.value}</span>
                  {(c.note || known) && (
                    <span className="block text-[16px] leading-snug text-fg2">{c.note || t(known!.label)}</span>
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
      )}
    </Card>
  );
}

// ─── Hours of use ────────────────────────────────────────────

export function RunsCard({
  itemId,
  runs,
  runCount,
  totalMinutes,
  sinceServiceMinutes,
  lastService,
}: {
  itemId: string;
  /** The most recent sessions, newest first. */
  runs: ItemRun[];
  /** All the sessions, including the ones not in `runs`. */
  runCount: number;
  totalMinutes: number;
  sinceServiceMinutes: number;
  lastService: string | null;
}) {
  const t = useT();
  const { locale } = t;
  const [open, setOpen] = useState(false);
  const [, start] = useTransition();
  const [state, action, saving] = useActionState<RunState, FormData>(async (prev, fd) => {
    const res = await addRun(itemId, prev, fd);
    if (res.ok) setOpen(false);
    return res;
  }, {});
  const due = sinceServiceMinutes >= SERVICE_HOURS * 60;
  const pct = Math.min(100, Math.round((sinceServiceMinutes / (SERVICE_HOURS * 60)) * 100));

  return (
    <Card className="p-5">
      <SectionTitle
        aside={
          !open && (
            <button onClick={() => setOpen(true)} className={`${btn.secondary} h-10`}>
              <Timer className="h-5 w-5" /> {t("Apuntar uso")}
            </button>
          )
        }
      >
        {t("Horas de uso")}
      </SectionTitle>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-ln bg-s3 p-3">
          <p className="text-[16px] text-fg3">{t("En total")}</p>
          <p className="font-display text-[24px] font-bold">{hoursText(totalMinutes)}</p>
        </div>
        <div className={`rounded-xl border p-3 ${due ? "border-red/50 bg-red2" : "border-ln bg-s3"}`}>
          <p className="text-[16px] text-fg3">
            {lastService ? t("Desde la última revisión") : t("Sin revisiones apuntadas")}
          </p>
          <p className={`font-display text-[24px] font-bold ${due ? "text-red" : ""}`}>
            {hoursText(sinceServiceMinutes)}
          </p>
          <div className="mt-1.5 h-1.5 rounded-full bg-s2" aria-hidden>
            <div className={`h-full rounded-full ${due ? "bg-red" : "bg-amb"}`} style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>
      {due && (
        <p role="alert" className="mt-3 flex items-start gap-2 text-red">
          <TriangleAlert className="mt-0.5 h-5 w-5 flex-none" />
          {t("Le toca limpieza y engrase: se recomienda cada {h} horas de uso.", { h: SERVICE_HOURS })}
        </p>
      )}

      {open && (
        <form action={action} className="appear mt-3 flex flex-col gap-3 rounded-xl border border-ln bg-s3 p-4">
          <div className="flex items-center justify-between">
            <span className="font-semibold">{t("¿Cuánto ha funcionado?")}</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t("Cerrar")}
              className="rounded p-1 text-fg3 hover:text-fg"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="run-hours">{t("Horas")}</Label>
              <input
                id="run-hours"
                name="hours"
                inputMode="decimal"
                defaultValue={state.values?.hours ?? "1"}
                className={field}
              />
            </div>
            <div>
              <Label htmlFor="run-minutes">{t("Minutos")}</Label>
              <input
                id="run-minutes"
                name="minutes"
                inputMode="numeric"
                defaultValue={state.values?.minutes ?? "0"}
                className={field}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="run-date">{t("Fecha")}</Label>
            <DateField
              id="run-date"
              name="ran_on"
              clearable={false}
              defaultValue={state.values?.ran_on ?? todayISO(TIME_ZONE)}
            />
          </div>
          <div>
            <Label htmlFor="run-notes" hint={t("opcional")}>
              {t("Notas")}
            </Label>
            <input
              id="run-notes"
              name="notes"
              maxLength={500}
              defaultValue={state.values?.notes}
              className={field}
              placeholder={t("p. ej. Jornada de puertas abiertas en el club")}
            />
          </div>
          {state.error && <p className="text-red">{state.error}</p>}
          <button className={btn.primary} disabled={saving}>
            {saving ? t("Guardando…") : t("Guardar")}
          </button>
        </form>
      )}

      {runs.length === 0 ? (
        !open && (
          <p className="mt-3 text-[17px] text-fg3">
            {t(
              "Apunta cuánto rato funciona en cada sesión. Te avisaremos cuando lleve {h} horas sin limpieza ni engrase.",
              { h: SERVICE_HOURS },
            )}
          </p>
        )
      ) : (
        <details className="mt-4">
          <summary className="cursor-pointer text-[17px] text-fg2">
            {t("Sesiones apuntadas ({n})", { n: runCount })}
          </summary>
          <ul className="mt-2 flex flex-col divide-y divide-ln">
            {runs.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-2 text-[17px]">
                <Gauge className="h-5 w-5 flex-none text-fg3" aria-hidden />
                <span className="flex-1">
                  {hoursText(r.minutes)}
                  <span className="block text-[16px] text-fg3">
                    {shortDate(r.ran_on, locale)}
                    {r.notes ? ` · ${r.notes}` : ""}
                  </span>
                </span>
                <button
                  onClick={() => start(() => deleteRun(itemId, r.id))}
                  aria-label={t("Borrar la sesión del {date}", { date: shortDate(r.ran_on, locale) })}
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
