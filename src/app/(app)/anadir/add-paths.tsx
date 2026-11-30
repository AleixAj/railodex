"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { BookOpen, Camera, Check, Loader2, Search, Sparkles, X } from "lucide-react";
import { btn, field } from "@/components/ui";
import type { Item } from "@/lib/types";
import { ItemWizard } from "@/components/item-wizard/item-wizard";
import { lookupModel, recognizePhoto, type Suggestion } from "./ai-actions";
import { searchCatalog, type CatalogMatch } from "./catalog-actions";

type WizardProps = Omit<React.ComponentProps<typeof ItemWizard>, "initial" | "mode">;
type Filled = { fields: Partial<Item>; from: "catalogo" | "ia"; summary?: string };

/**
 * Above the step-by-step form: type a maker and reference and pick the model from
 * Railodex's own catalogue (instant). When it isn't there yet, the AI can try.
 */
export function AddPiece({
  aiReady,
  initial,
  formKey,
  wizard,
}: {
  aiReady: boolean;
  initial?: Partial<Item>;
  formKey: string;
  wizard: WizardProps;
}) {
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<CatalogMatch[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [filled, setFilled] = useState<Filled | null>(null);
  const [aiError, setAiError] = useState("");
  const [aiPending, startAi] = useTransition();
  // Each fill bumps this, which remounts the form with the new values.
  const [version, setVersion] = useState(0);
  const photoInput = useRef<HTMLInputElement>(null);
  const latest = useRef("");

  // Search as they type, after a short pause, and ignore answers to older text.
  useEffect(() => {
    const q = query.trim();
    latest.current = q;
    if (q.length < 3) return;
    const t = setTimeout(async () => {
      setSearching(true);
      const found = await searchCatalog(q);
      if (latest.current !== q) return;
      setMatches(found);
      setSearching(false);
    }, 250);
    return () => clearTimeout(t);
  }, [query]);

  const fill = (next: Filled | null) => {
    setFilled(next);
    setVersion((v) => v + 1);
  };

  const fromAi = (res: Suggestion) => {
    if (res.fields) {
      setAiError("");
      fill({ fields: res.fields, from: "ia", summary: res.summary });
    } else setAiError(res.error ?? "No se ha podido identificar.");
  };

  const onPhoto = (file?: File) => {
    if (!file) return;
    startAi(async () => {
      try {
        fromAi(await recognizePhoto(await smallJpeg(file), "image/jpeg"));
      } catch {
        setAiError("No se ha podido leer la foto.");
      }
    });
  };

  const shown = query.trim().length >= 3 ? matches : null;
  const merged: Partial<Item> | undefined = filled
    ? {
        ...initial,
        ...dropEmpty(filled.fields),
        details: { ...initial?.details, ...dropEmpty(filled.fields.details ?? {}) },
      }
    : initial;

  return (
    <>
      <section className="card-surface flex flex-col gap-3 rounded-2xl border border-ln bg-s1 p-5">
        <div>
          <h2 className="flex items-center gap-2 text-[19px] font-semibold">
            <BookOpen className="h-5 w-5 text-ambtx" /> ¿Tienes la referencia?
          </h2>
          <p className="text-[17px] text-fg3">
            Escribe el fabricante y el número de la caja. Si el modelo ya está en el catálogo de Railodex, se rellena
            solo.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-fg3" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="p. ej. Roco 73845"
              aria-label="Fabricante y referencia"
              className={`${field} pl-11`}
              autoComplete="off"
            />
          </div>
          {aiReady && (
            <button type="button" onClick={() => photoInput.current?.click()} className={`${btn.secondary} flex-none`}>
              <Camera className="h-5 w-5" /> Reconocer por foto
            </button>
          )}
        </div>
        <input
          ref={photoInput}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          tabIndex={-1}
          aria-label="Foto del tren o de la caja"
          onChange={(e) => {
            onPhoto(e.target.files?.[0]);
            e.target.value = "";
          }}
        />

        {shown && shown.length > 0 && (
          <ul className="appear flex flex-col gap-2" aria-label="Modelos encontrados">
            {shown.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => fill({ fields: m.fields, from: "catalogo" })}
                  className="press flex min-h-14 w-full items-center gap-3 rounded-xl border border-ln2 bg-s3 px-4 py-2.5 text-left hover:border-amb"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{m.label}</span>
                    <span className="block truncate text-[16px] text-fg3">{m.sub}</span>
                  </span>
                  <span className="flex-none text-[16px] font-medium text-ambtx">Usar este</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {shown && shown.length === 0 && !searching && (
          <div className="appear flex flex-col gap-2 rounded-xl border border-dashed border-ln2 p-4">
            <p className="text-[17px] text-fg2">
              Todavía no está en el catálogo. Rellénala a mano abajo: cuando la guardes, quedará para la próxima vez.
            </p>
            {aiReady && (
              <button
                type="button"
                disabled={aiPending}
                onClick={() => startAi(async () => fromAi(await lookupModel(query)))}
                className={`${btn.secondary} self-start`}
              >
                <Sparkles className="h-5 w-5" /> Preguntar a la IA
              </button>
            )}
          </div>
        )}

        {aiPending && (
          <p role="status" className="flex items-center gap-2 text-[17px] text-ambtx">
            <Loader2 className="h-5 w-5 animate-spin" /> La IA lo está mirando. Puede tardar unos segundos…
          </p>
        )}
        {!aiPending && aiError && (
          <p role="alert" className="rounded-xl border border-red/40 bg-red2 p-3 text-red">
            {aiError}
          </p>
        )}
        {filled && (
          <div
            role="status"
            className={`appear flex items-start gap-3 rounded-xl border p-4 ${
              filled.from === "ia" ? "border-amb/50 bg-amb2" : "border-grn/40 bg-grn2"
            }`}
          >
            {filled.from === "ia" ? (
              <Sparkles className="mt-0.5 h-5 w-5 flex-none text-ambtx" />
            ) : (
              <Check className="mt-0.5 h-5 w-5 flex-none text-grn" />
            )}
            <div className="flex-1">
              <p className="font-semibold">
                {filled.from === "ia"
                  ? "He rellenado el formulario con lo que sabe la IA. Puede equivocarse: revísalo antes de guardar."
                  : "Formulario rellenado con el catálogo. Completa lo que es solo tuyo: precio, estado, fotos…"}
              </p>
              {filled.summary && <p className="mt-1 text-fg2">{filled.summary}</p>}
            </div>
            <button
              onClick={() => fill(null)}
              aria-label="Deshacer y vaciar el formulario"
              className="rounded-lg p-1.5 text-fg3 hover:bg-s2 hover:text-fg"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        )}
      </section>

      <ItemWizard key={`${formKey}-${version}`} mode="crear" initial={merged} {...wizard} />
    </>
  );
}

function dropEmpty<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ""),
  ) as Partial<T>;
}

// Server actions accept about 1 MB, so the photo goes as a 1280px JPEG (~200 KB).
// That's plenty to recognise a train.
async function smallJpeg(file: File) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const dataUrl = canvas.toDataURL("image/jpeg", 0.8);
  return dataUrl.slice(dataUrl.indexOf(",") + 1);
}
