"use server";

import { getLocale, tr } from "@/lib/i18n/server";
import { requireUser } from "@/lib/supabase/server";
import { EPOCHS, KINDS, SCALES, TRACTIONS } from "@/lib/catalog";
import type { Item } from "@/lib/types";

// The summary comes back in the visitor's language.
const LANGUAGE_NAME = { ca: "catalán", es: "español", en: "inglés", fr: "francés" } as const;

// Fills the form from a catalogue number ("Roco 73845") when it isn't in our own catalogue yet, using Google's
// Gemini. It's a first draft for the person to check, never saved straight away.

export type Suggestion = { fields?: Partial<Item>; summary?: string; error?: string };

// Tried in order: if one is overloaded or out of quota, the next one answers.
// The "lite" models were faster but made up wrong locos in tests, so they're left out.
// Web search (google_search) would help with catalogue numbers, but it isn't in the free tier.
const MODELS = [process.env.GEMINI_MODEL, "gemini-3-flash-preview", "gemini-3.6-flash"].filter(
  (m, i, all): m is string => Boolean(m) && all.indexOf(m) === i,
);

const SHAPE = `Devuelve SOLO un objeto JSON, sin texto alrededor, con estas claves (omite las que no sepas con seguridad, no inventes):
{
  "found": true | false,
  "kind": "locomotora" | "automotor" | "coche" | "vagon" | "accesorio",
  "traction": "vapor" | "diesel" | "electrica" | "hibrida",
  "system": "digital" | "analogico",
  "manufacturer": "Roco",
  "catalog_ref": "73845",
  "scale": ${JSON.stringify(SCALES.map((s) => s.id).join(" | "))},
  "epoch": "I" | "II" | "III" | "IV" | "V" | "VI",
  "railway": "RENFE",
  "road_number": "333.014",
  "name": "RENFE 333.014",
  "livery": "Gris y amarillo Talgo",
  "wheelArrangement": "Co'Co'",
  "protocol": "DCC" | "mfx" | "Motorola" | "Multiprotocolo" | "Selectrix",
  "lengthMm": 241,
  "ean": "9005033738454",
  "modelYear": 2019,
  "summary": "Una frase en __LANG__ explicando qué has identificado y lo que no es seguro."
}`;

// The free Gemini quota is shared by everyone using the app, so one person pressing the
// button over and over shouldn't use it up. Kept in memory: rough, but enough for now.
const RECENT = new Map<string, number[]>();
const MAX_PER_WINDOW = 10;
const WINDOW_MS = 10 * 60_000;

function tooMany(userId: string) {
  const now = Date.now();
  const times = (RECENT.get(userId) ?? []).filter((t) => now - t < WINDOW_MS);
  if (times.length >= MAX_PER_WINDOW) return true;
  RECENT.set(userId, [...times, now]);
  return false;
}

export async function lookupModel(query: string): Promise<Suggestion> {
  const { userId, isDemo } = await requireUser();
  // The free AI quota is shared by everyone; anonymous demo visitors could use it all up.
  if (isDemo) return { error: await tr("En la demo no se puede preguntar a la IA. Con tu cuenta, sí.") };
  if (tooMany(userId)) return { error: await tr("Has preguntado muchas veces seguidas. Espera unos minutos.") };
  const q = query.trim().slice(0, 120);
  if (q.length < 3) return { error: await tr("Escribe el fabricante y la referencia, por ejemplo «Roco 73845».") };
  return ask([
    {
      text: `Eres un experto en modelismo ferroviario. Dime los datos del modelo «${q}» (fabricante y número de catálogo). Si no reconoces esa referencia con seguridad, responde {"found": false, "summary": "..."} en vez de suponer.\n${SHAPE.replace("__LANG__", LANGUAGE_NAME[await getLocale()])}`,
    },
  ]);
}

async function ask(parts: object[]): Promise<Suggestion> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return { error: await tr("La IA todavía no está configurada.") };

  let res: Response | undefined;
  let lastStatus = 0;
  for (const model of MODELS) {
    try {
      res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [{ role: "user", parts }],
          // Low thinking: same answers in tests, but seconds instead of a minute.
          generationConfig: { temperature: 0.2, thinkingConfig: { thinkingLevel: "low" } },
        }),
        signal: AbortSignal.timeout(30_000),
      });
    } catch {
      res = undefined;
      continue;
    }
    if (res.ok) break;
    lastStatus = res.status;
    res = undefined;
  }
  if (!res) {
    if (lastStatus === 429)
      return { error: await tr("Se ha llegado al límite gratuito de la IA por hoy. Prueba mañana.") };
    return { error: await tr("La IA está muy ocupada ahora mismo. Vuelve a intentarlo en un rato.") };
  }

  const body = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const text = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  const json = text.match(/\{[\s\S]*\}/)?.[0];
  if (!json) return { error: await tr("No se ha podido identificar. Rellénala a mano.") };

  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(json);
  } catch {
    return { error: await tr("No se ha podido identificar. Rellénala a mano.") };
  }
  if (raw.found === false) {
    return { error: typeof raw.summary === "string" ? raw.summary : await tr("No se ha encontrado ese modelo.") };
  }
  return { fields: clean(raw), summary: typeof raw.summary === "string" ? raw.summary.slice(0, 400) : undefined };
}

/** Keeps only values the form understands, so a confused answer can't break it. */
function clean(raw: Record<string, unknown>): Partial<Item> {
  const str = (v: unknown, max = 120) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);
  const num = (v: unknown, min: number, max: number) =>
    typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? Math.round(v) : undefined;
  const oneOf = <T extends string>(v: unknown, list: readonly T[]) =>
    typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : undefined;

  const kind = oneOf(
    raw.kind,
    KINDS.map((k) => k.id),
  );
  const tractor = kind === "locomotora" || kind === "automotor";
  const fields: Partial<Item> = {
    kind,
    traction: tractor
      ? (oneOf(
          raw.traction,
          TRACTIONS.map((t) => t.id),
        ) ?? null)
      : null,
    system: tractor ? (oneOf(raw.system, ["digital", "analogico"] as const) ?? null) : null,
    manufacturer: str(raw.manufacturer),
    catalog_ref: str(raw.catalog_ref, 40) ?? null,
    scale: oneOf(
      raw.scale,
      SCALES.map((s) => s.id),
    ),
    epoch: oneOf(raw.epoch, EPOCHS) ?? null,
    railway: str(raw.railway, 60) ?? null,
    road_number: str(raw.road_number, 40) ?? null,
    name: str(raw.name, 200),
    details: {
      livery: str(raw.livery),
      wheelArrangement: tractor ? str(raw.wheelArrangement, 20) : undefined,
      protocol: str(raw.protocol, 20),
      lengthMm: num(raw.lengthMm, 10, 3000),
      ean: typeof raw.ean === "string" && /^\d{8,14}$/.test(raw.ean) ? raw.ean : undefined,
      modelYear: num(raw.modelYear, 1900, 2100),
    },
  };
  return fields;
}
