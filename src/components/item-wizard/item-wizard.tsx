"use client";

// Add / edit wizard. This file only holds the state, the step list and saving;
// each step's fields live in steps.tsx.

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import type { Item, ItemDetails } from "@/lib/types";
import { msg } from "@/lib/i18n/translate";
import { btn } from "@/components/ui";
import { saveItem, type ItemPayload } from "@/app/(app)/anadir/actions";
import { toPayload } from "./payload";
import { Preview } from "./preview";
import {
  isTractor,
  StepIdentity,
  StepKind,
  StepPhotos,
  StepPurchase,
  StepRolling,
  StepSystem,
  StepTraction,
  type NewPhoto,
} from "./steps";
import { useT } from "@/lib/i18n/client";

type StepId = "tipo" | "traccion" | "clase" | "sistema" | "identificacion" | "compra" | "fotos" | "revision";

const STEP_LABELS: Record<StepId, string> = {
  tipo: msg("Tipo"),
  traccion: msg("Tracción"),
  clase: msg("Clase"),
  sistema: msg("Sistema"),
  identificacion: msg("Identificación"),
  compra: msg("Compra y origen"),
  fotos: msg("Fotos y ubicación"),
  revision: msg("Revisión"),
};

export type ExistingPhoto = { id: string; path: string; url: string };

type Props = {
  userId: string;
  initial?: Partial<Item>;
  existingPhotos?: ExistingPhoto[];
  addresses: { id: string; name: string; address: number }[];
  mode: "crear" | "editar";
};

export function ItemWizard({ userId, initial, existingPhotos = [], addresses, mode }: Props) {
  const t = useT();
  const router = useRouter();
  const [form, setForm] = useState<ItemPayload>(() => toPayload(initial));
  const [step, setStep] = useState<StepId>(mode === "editar" ? "identificacion" : "tipo");
  const [direction, setDirection] = useState<"forward" | "back">("forward");
  const [keptPhotos, setKeptPhotos] = useState(existingPhotos);
  const [newPhotos, setNewPhotos] = useState<NewPhoto[]>([]);
  const [error, setError] = useState("");
  const [saving, startSaving] = useTransition();

  // Ask before closing the tab or reloading with unsaved changes (a long form is painful to redo).
  const [pristine] = useState(() => JSON.stringify(form));
  const dirty =
    JSON.stringify(form) !== pristine || newPhotos.length > 0 || keptPhotos.length !== existingPhotos.length;
  useEffect(() => {
    if (!dirty || saving) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, saving]);

  const set = <K extends keyof ItemPayload>(key: K, value: ItemPayload[K]) => setForm((f) => ({ ...f, [key]: value }));
  const setD = <K extends keyof ItemDetails>(key: K, value: ItemDetails[K]) =>
    setForm((f) => ({ ...f, details: { ...f.details, [key]: value } }));
  const stepProps = { form, setForm, set, setD };

  // Which steps show up depends on the kind of piece.
  const tractor = isTractor(form.kind);
  const rolling = form.kind === "coche" || form.kind === "vagon";
  const steps = useMemo<StepId[]>(() => {
    const list: StepId[] = ["tipo"];
    if (tractor) list.push("traccion");
    if (rolling) list.push("clase");
    if (tractor) list.push("sistema");
    list.push("identificacion", "compra", "fotos", "revision");
    return list;
  }, [tractor, rolling]);
  const idx = steps.indexOf(step);

  const missing = [
    !form.kind && t("tipo"),
    !form.manufacturer.trim() && t("fabricante"),
    !form.scale && t("escala"),
  ].filter(Boolean);
  const canSave = missing.length === 0;

  const go = (to: number) => {
    setDirection(to < idx ? "back" : "forward");
    setError("");
    setStep(steps[Math.max(0, Math.min(steps.length - 1, to))]);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const save = (andAnother = false) => {
    if (!canSave) {
      setError(t("Faltan datos obligatorios: {list}.", { list: missing.join(", ") }));
      setStep(form.kind ? "identificacion" : "tipo");
      return;
    }
    setError("");
    startSaving(async () => {
      // The browser Supabase client is the heaviest library on this page and only
      // needed when photos changed, so it loads here, alongside the save.
      const photosChanged =
        newPhotos.length > 0 ||
        keptPhotos.length !== existingPhotos.length ||
        keptPhotos.some((p, i) => p.id !== existingPhotos[i]?.id);
      const photoTools = photosChanged ? Promise.all([import("@/lib/supabase/client"), import("./photos")]) : null;
      // If the save fails we never await it: keep a failed download from showing as an unhandled error
      photoTools?.catch(() => {});
      let res: Awaited<ReturnType<typeof saveItem>>;
      try {
        res = await saveItem(form, mode === "editar" ? initial?.id : undefined);
      } catch {
        // Without this a dropped connection ends on the error page and everything typed is lost.
        setError(t("No hay conexión con el servidor. Revisa internet y vuelve a pulsar Guardar."));
        return;
      }
      if (res.error || !res.id) {
        setError(res.error ?? t("No se ha podido guardar."));
        return;
      }

      let failed = 0;
      if (photoTools) {
        try {
          const [{ createClient }, { syncPhotos }] = await photoTools;
          failed = await syncPhotos(createClient(), {
            userId,
            itemId: res.id,
            before: existingPhotos,
            kept: keptPhotos,
            added: newPhotos.map((p) => p.file),
          });
        } catch {
          // Code for the photos didn't arrive (connection dropped): the piece is saved, the new photos aren't.
          failed = newPhotos.length || 1;
        }
      }
      newPhotos.forEach((p) => URL.revokeObjectURL(p.url));

      // The piece is already saved, so go to its page even if a photo failed;
      // staying here would create it a second time on the next save.
      if (failed) {
        router.push(`/coleccion/${res.id}?fotos_fallidas=${failed}`);
        router.refresh();
        return;
      }
      if (andAnother) {
        // Keep the shared fields (type, maker, scale, railway, epoch, purchase) so a set of coaches goes in quickly.
        setForm((f) => ({
          ...f,
          name: "",
          catalog_ref: "",
          road_number: "",
          dcc_address: "",
          notes: "",
          details: { ...f.details, ean: undefined },
        }));
        setNewPhotos([]);
        setKeptPhotos([]);
        setStep("identificacion");
        router.refresh();
        window.scrollTo({ top: 0 });
        return;
      }
      router.push(`/coleccion/${res.id}`);
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <h1 className="font-display text-[34px] font-bold tracking-tight">
          {mode === "editar" ? t("Editar artículo") : t("Nuevo artículo")}
        </h1>
        <span className="text-fg3">{t("Solo son obligatorios tipo, fabricante y escala.")}</span>
      </div>

      <Stepper steps={steps} current={step} onPick={(i) => (form.kind || i === 0 ? go(i) : undefined)} />

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 rounded-xl border border-ln bg-s1 p-5 sm:p-7">
          {/* Keyed by step so each new step animates in from the side it comes from. */}
          <div key={step} className={direction === "back" ? "step-back" : "step-forward"}>
            <p className="font-mono text-[15px] text-fg3">
              {t("Paso {n} de {total}", { n: idx + 1, total: steps.length })}
            </p>
            <h2 className="mt-1 font-display text-[28px] font-bold tracking-tight">{t(STEP_LABELS[step])}</h2>

            <div className="mt-5 flex flex-col gap-6">
              {step === "tipo" && <StepKind {...stepProps} />}
              {step === "traccion" && tractor && <StepTraction {...stepProps} />}
              {step === "clase" && rolling && <StepRolling {...stepProps} />}
              {step === "sistema" && <StepSystem {...stepProps} addresses={addresses} itemId={initial?.id} />}
              {step === "identificacion" && <StepIdentity {...stepProps} />}
              {step === "compra" && <StepPurchase {...stepProps} />}
              {step === "fotos" && (
                <StepPhotos
                  {...stepProps}
                  keptPhotos={keptPhotos}
                  setKeptPhotos={setKeptPhotos}
                  newPhotos={newPhotos}
                  setNewPhotos={setNewPhotos}
                />
              )}
              {step === "revision" && (
                <>
                  <p className="text-fg2">{t("Revisa que todo esté bien. Podrás editarlo cuando quieras.")}</p>
                  {!canSave && (
                    <p role="alert" className="rounded-lg border border-red/40 bg-red2 p-3 text-red">
                      {t("Faltan datos obligatorios: {list}.", { list: missing.join(", ") })}
                    </p>
                  )}
                  {mode === "crear" && (
                    <button onClick={() => save(true)} disabled={saving} className={`${btn.secondary} self-start`}>
                      <Plus className="h-4 w-4" /> {t("Guardar y añadir otro parecido")}
                    </button>
                  )}
                </>
              )}

              {error && (
                <p role="alert" className="rounded-lg border border-red/40 bg-red2 p-3 text-red">
                  {error}
                </p>
              )}
            </div>
          </div>

          <div className="mt-8 flex items-center justify-between gap-2 border-t border-ln pt-5">
            <button
              onClick={() => go(idx - 1)}
              disabled={idx === 0}
              aria-label={t("Atrás")}
              className={`${btn.ghost} disabled:invisible`}
            >
              <ChevronLeft className="h-5 w-5" /> <span className="hidden sm:inline">{t("Atrás")}</span>
            </button>
            <div className="flex gap-2">
              {step !== "revision" && canSave && (
                <button
                  onClick={() => save()}
                  disabled={saving}
                  className={`${btn.secondary} whitespace-nowrap max-sm:px-3.5`}
                >
                  {saving ? t("Guardando…") : t("Guardar ya")}
                </button>
              )}
              {step === "revision" ? (
                <button
                  onClick={() => save()}
                  disabled={saving || !canSave}
                  className={`${btn.primary} whitespace-nowrap max-sm:px-3.5`}
                >
                  <Check className="h-5 w-5" />{" "}
                  {saving ? t("Guardando…") : mode === "editar" ? t("Guardar cambios") : t("Guardar artículo")}
                </button>
              ) : (
                <button
                  onClick={() => go(idx + 1)}
                  disabled={step === "tipo" && !form.kind}
                  className={`${btn.primary} whitespace-nowrap max-sm:px-3.5`}
                >
                  {t("Siguiente")} <ChevronRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        <Preview form={form} cover={keptPhotos[0]?.url ?? newPhotos[0]?.url} />
      </div>
    </div>
  );
}

function Stepper({ steps, current, onPick }: { steps: StepId[]; current: StepId; onPick: (i: number) => void }) {
  const t = useT();
  const idx = steps.indexOf(current);
  return (
    <ol className="flex gap-1 overflow-x-auto pb-1" aria-label={t("Pasos")}>
      {steps.map((s, i) => {
        const done = i < idx;
        const active = s === current;
        return (
          <li key={s} className="flex flex-none items-center">
            <button
              onClick={() => onPick(i)}
              aria-current={active ? "step" : undefined}
              className={`flex h-10 items-center gap-2 rounded-full px-3 text-[17px] ${active ? "bg-amb2 font-semibold text-ambtx" : done ? "text-fg2 hover:bg-s2" : "text-fg3 hover:bg-s2"}`}
            >
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full font-mono text-[14px] ${active ? "bg-amb text-[#1a1714]" : done ? "bg-grn text-[#12110f]" : "border border-ln2"}`}
              >
                {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
              </span>
              {t(STEP_LABELS[s])}
            </button>
            {i < steps.length - 1 && <span className="mx-1 h-px w-5 bg-ln2" aria-hidden />}
          </li>
        );
      })}
    </ol>
  );
}
