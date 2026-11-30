"use client";

import { useCallback, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, ScanBarcode, Search, Sparkles, X } from "lucide-react";
import { BarcodeScanner } from "@/components/barcode-scanner";
import { btn, field } from "@/components/ui";
import type { Item } from "@/lib/types";
import { ItemWizard } from "@/components/item-wizard/item-wizard";
import { lookupModel, recognizePhoto, type Suggestion } from "./ai-actions";

type WizardProps = Omit<React.ComponentProps<typeof ItemWizard>, "initial" | "mode">;

/**
 * The quick ways to add a piece (barcode, catalogue search, photo) and the
 * step-by-step form below. A suggestion from the AI refills the form.
 */
export function AddPiece({
  startScanning,
  aiReady,
  initial,
  formKey,
  wizard,
}: {
  startScanning: boolean;
  aiReady: boolean;
  initial?: Partial<Item>;
  formKey: string;
  wizard: WizardProps;
}) {
  const router = useRouter();
  const [scanning, setScanning] = useState(startScanning);
  const [mode, setMode] = useState<"buscar" | "foto" | null>(null);
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<Suggestion & { n: number }>({ n: 0 });
  const [pending, start] = useTransition();
  const photoInput = useRef<HTMLInputElement>(null);

  // Reload the page with the code; the server checks whether you already own it.
  const handleCode = useCallback(
    (code: string) => {
      setScanning(false);
      router.push(`/anadir?ean=${encodeURIComponent(code)}`);
    },
    [router],
  );

  // Each new suggestion bumps `n`, which remounts the form with the new values.
  const apply = (res: Suggestion) => setResult((r) => ({ ...res, n: res.fields ? r.n + 1 : r.n }));

  const onPhoto = (file?: File) => {
    if (!file) return;
    start(async () => {
      try {
        const base64 = await smallJpeg(file);
        apply(await recognizePhoto(base64, "image/jpeg"));
      } catch {
        apply({ error: "No se ha podido leer la foto." });
      }
    });
  };

  const merged: Partial<Item> | undefined = result.fields
    ? {
        ...initial,
        ...dropEmpty(result.fields),
        details: { ...initial?.details, ...dropEmpty(result.fields.details ?? {}) },
      }
    : initial;

  return (
    <>
      <div className="flex flex-col gap-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <PathButton
            icon={ScanBarcode}
            title="Escanear código de barras"
            text="Apunta al EAN de la caja"
            onClick={() => setScanning(true)}
          />
          {aiReady ? (
            <>
              <PathButton
                icon={Search}
                title="Buscar en el catálogo"
                text="Escribe «Roco 73845» y se rellena solo"
                active={mode === "buscar"}
                onClick={() => setMode(mode === "buscar" ? null : "buscar")}
              />
              <PathButton
                icon={Sparkles}
                title="Reconocer por foto"
                text="Haz una foto al tren o a su caja"
                active={mode === "foto"}
                onClick={() => {
                  setMode("foto");
                  photoInput.current?.click();
                }}
              />
            </>
          ) : (
            <>
              <Soon icon={Search} title="Buscar en el catálogo" text="Escribe «Roco 73845» y se rellena solo" />
              <Soon icon={Sparkles} title="Foto con IA" text="Propone fabricante, modelo y escala" />
            </>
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

        {mode === "buscar" && (
          <form
            className="appear flex flex-col gap-2 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              start(async () => apply(await lookupModel(query)));
            }}
          >
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Fabricante y referencia, p. ej. Roco 73845"
              aria-label="Fabricante y referencia"
              className={field}
            />
            <button disabled={pending} className={`${btn.primary} flex-none`}>
              <Search className="h-5 w-5" /> Buscar
            </button>
          </form>
        )}

        {pending && (
          <p role="status" className="flex items-center gap-2 text-[17px] text-ambtx">
            <Loader2 className="h-5 w-5 animate-spin" />
            {mode === "foto" ? "Mirando la foto…" : "Buscando el modelo…"} Puede tardar unos segundos.
          </p>
        )}
        {!pending && result.error && (
          <p role="alert" className="rounded-xl border border-red/40 bg-red2 p-3 text-red">
            {result.error}
          </p>
        )}
        {!pending && result.fields && !result.error && (
          <div role="status" className="appear flex items-start gap-3 rounded-xl border border-amb/50 bg-amb2 p-4">
            <Sparkles className="mt-0.5 h-5 w-5 flex-none text-ambtx" />
            <div className="flex-1">
              <p className="font-semibold">
                He rellenado el formulario con lo que sabe la IA. Puede equivocarse: revísalo antes de guardar.
              </p>
              {result.summary && <p className="mt-1 text-fg2">{result.summary}</p>}
            </div>
            <button
              onClick={() => setResult((r) => ({ n: r.n + 1 }))}
              aria-label="Deshacer lo que ha puesto la IA"
              className="rounded-lg p-1.5 text-fg3 hover:bg-s2 hover:text-fg"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        )}
        {scanning && <BarcodeScanner onCode={handleCode} onClose={() => setScanning(false)} />}
      </div>

      <ItemWizard key={`${formKey}-${result.n}`} mode="crear" initial={merged} {...wizard} />
    </>
  );
}

function PathButton({
  icon: Icon,
  title,
  text,
  onClick,
  active,
}: {
  icon: typeof Search;
  title: string;
  text: string;
  onClick: () => void;
  active?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`press flex items-center gap-3 rounded-xl border bg-s1 p-3.5 text-left hover:border-amb ${
        active ? "border-amb" : "border-ln2"
      }`}
    >
      <Icon className="h-6 w-6 flex-none text-ambtx" strokeWidth={1.5} />
      <span className="min-w-0">
        <span className="block font-semibold">{title}</span>
        <span className="block truncate text-[16px] text-fg3">{text}</span>
      </span>
    </button>
  );
}

function Soon({ icon: Icon, title, text }: { icon: typeof Search; title: string; text: string }) {
  return (
    <div
      className="hidden items-center gap-3 rounded-xl border border-dashed border-ln2 p-3.5 text-fg3 sm:flex"
      aria-disabled
    >
      <Icon className="h-6 w-6 flex-none" strokeWidth={1.5} />
      <span className="min-w-0">
        <span className="flex items-center gap-2 font-semibold text-fg2">
          {title} <span className="rounded border border-ln2 px-1 font-mono text-[13px] font-normal">pronto</span>
        </span>
        <span className="block truncate text-[16px]">{text}</span>
      </span>
    </div>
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
