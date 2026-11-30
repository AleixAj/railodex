"use server";

import { requireUser } from "@/lib/supabase/server";
import { EPOCHS, KINDS, SCALES, TRACTIONS } from "@/lib/catalog";
import type { Item } from "@/lib/types";

// Fills the form from a catalogue number ("Roco 73845") or a photo, using Google's
// Gemini. It's a first draft for the person to check, never saved straight away.

export type Suggestion = { fields?: Partial<Item>; summary?: string; error?: string };

const MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const MAX_PHOTO_BYTES = 4 * 1024 * 1024;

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
  "protocol": "DCC" | "mfx" | "Motorola" | "Selectrix" | "Multiprotocolo",
  "lengthMm": 241,
  "ean": "9005033738454",
  "modelYear": 2019,
  "summary": "Una frase en español explicando qué has identificado y lo que no es seguro."
}`;

export async function lookupModel(query: string): Promise<Suggestion> {
  await requireUser();
  const q = query.trim().slice(0, 120);
  if (q.length < 3) return { error: "Escribe el fabricante y la referencia, por ejemplo «Roco 73845»." };
  return ask(
    [
      {
        text: `Eres un experto en modelismo ferroviario. Busca el modelo «${q}» (fabricante y número de catálogo) en las webs de los fabricantes y tiendas, y dime sus datos.\n${SHAPE}`,
      },
    ],
    true,
  );
}

export async function recognizePhoto(base64: string, mime: string): Promise<Suggestion> {
  await requireUser();
  if (!["image/jpeg", "image/webp", "image/png"].includes(mime))
    return { error: "La foto tiene que ser JPG, PNG o WebP." };
  if (base64.length * 0.75 > MAX_PHOTO_BYTES) return { error: "La foto es demasiado grande." };
  return ask(
    [
      { inlineData: { mimeType: mime, data: base64 } },
      {
        text: `Eres un experto en modelismo ferroviario. Mira esta foto de un modelo de tren (o de su caja) e identifícalo: tipo, compañía, serie, época, escala si se puede deducir y, si se lee en la caja, fabricante y referencia.\n${SHAPE}`,
      },
    ],
    false,
  );
}

async function ask(parts: object[], search: boolean): Promise<Suggestion> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return { error: "La IA todavía no está configurada." };

  let res: Response;
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        // Searching the web is what makes "Roco 73845" work; a photo doesn't need it.
        ...(search ? { tools: [{ google_search: {} }] } : {}),
        generationConfig: { temperature: 0.2 },
      }),
      signal: AbortSignal.timeout(45_000),
    });
  } catch {
    return { error: "La IA ha tardado demasiado. Vuelve a intentarlo." };
  }
  if (res.status === 429) return { error: "Se ha llegado al límite gratuito de la IA por hoy. Prueba mañana." };
  if (!res.ok) return { error: "La IA no ha podido responder. Vuelve a intentarlo en un rato." };

  const body = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const text = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  const json = text.match(/\{[\s\S]*\}/)?.[0];
  if (!json) return { error: "No se ha podido identificar. Rellénala a mano." };

  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(json);
  } catch {
    return { error: "No se ha podido identificar. Rellénala a mano." };
  }
  if (raw.found === false) {
    return { error: typeof raw.summary === "string" ? raw.summary : "No se ha encontrado ese modelo." };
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
