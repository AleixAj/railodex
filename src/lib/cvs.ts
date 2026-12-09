import { msg } from "./i18n/translate";

// CVs ("configuration variables") are the decoder's settings: numbered boxes that each
// hold a value from 0 to 255. These are the ones every DCC decoder shares (NMRA S-9.2.2);
// the rest depend on the maker, so they get a free note instead.

export type Cv = { cv: number; value: number; note?: string };

export const CV_MAX = 1024;
export const MAX_CVS = 200;

export const COMMON_CVS: { cv: number; label: string; help: string }[] = [
  { cv: 1, label: msg("Dirección corta"), help: msg("La dirección de 1 a 127.") },
  { cv: 2, label: msg("Velocidad mínima"), help: msg("Lo que necesita para empezar a moverse.") },
  { cv: 3, label: msg("Aceleración"), help: msg("Cuánto tarda en coger velocidad. Más alto, más suave.") },
  { cv: 4, label: msg("Frenada"), help: msg("Cuánto tarda en parar. Más alto, más suave.") },
  { cv: 5, label: msg("Velocidad máxima"), help: msg("El tope de velocidad.") },
  { cv: 6, label: msg("Velocidad media"), help: msg("La velocidad a mitad del mando.") },
  { cv: 7, label: msg("Versión del decoder"), help: msg("Solo se lee: no se cambia.") },
  { cv: 8, label: msg("Fabricante del decoder"), help: msg("Escribir 8 aquí suele devolver el decoder a fábrica.") },
  { cv: 17, label: msg("Dirección larga (1.ª parte)"), help: msg("Para direcciones de 128 en adelante.") },
  { cv: 18, label: msg("Dirección larga (2.ª parte)"), help: msg("Para direcciones de 128 en adelante.") },
  { cv: 19, label: msg("Dirección de doble tracción"), help: msg("Para llevar dos locomotoras juntas.") },
  { cv: 29, label: msg("Configuración"), help: msg("Dirección larga o corta, sentido de marcha, modo analógico…") },
];

export const cvLabel = (cv: number) => COMMON_CVS.find((c) => c.cv === cv);

/** Keeps only valid CVs, one row per number, sorted. */
export function cleanCvs(value: unknown): Cv[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const byNumber = new Map<number, Cv>();
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const cv = Number((raw as Cv).cv);
    const val = Number((raw as Cv).value);
    if (!Number.isInteger(cv) || cv < 1 || cv > CV_MAX) continue;
    if (!Number.isInteger(val) || val < 0 || val > 255) continue;
    const note = typeof (raw as Cv).note === "string" ? (raw as Cv).note!.trim().slice(0, 80) : "";
    byNumber.set(cv, note ? { cv, value: val, note } : { cv, value: val });
  }
  const list = [...byNumber.values()].sort((a, b) => a.cv - b.cv).slice(0, MAX_CVS);
  return list.length ? list : undefined;
}
