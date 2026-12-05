// Every list of options used in the app. New makers, wheel arrangements etc. go here.

import { msg } from "@/lib/i18n/translate";

export const KINDS = [
  { id: "locomotora", label: msg("Locomotora"), hint: msg("Vapor, diésel, eléctrica"), icon: "TrainFront" },
  {
    id: "automotor",
    label: msg("Automotor / unidad múltiple"),
    hint: msg("Ferrobús, TER, Schienenbus"),
    icon: "TramFront",
  },
  { id: "coche", label: msg("Coche de viajeros"), hint: msg("Talgo, Silberling, coche cama"), icon: "Armchair" },
  { id: "vagon", label: msg("Vagón de mercancías"), hint: msg("Tolva, cisterna, plataforma"), icon: "Container" },
  { id: "accesorio", label: msg("Accesorio"), hint: msg("Vías, edificios, señales, figuras"), icon: "Signpost" },
] as const;
export type Kind = (typeof KINDS)[number]["id"];

export const TRACTIONS = [
  { id: "vapor", label: msg("Vapor") },
  { id: "diesel", label: msg("Diésel") },
  { id: "electrica", label: msg("Eléctrica") },
  { id: "hibrida", label: msg("Híbrida / otra") },
] as const;
export type Traction = (typeof TRACTIONS)[number]["id"];

/** UIC wheel arrangements, with the Whyte (steam) or AAR (diesel/electric) equivalent. */
export const WHEEL_ARRANGEMENTS: Record<Traction, { uic: string; alt?: string }[]> = {
  vapor: [
    { uic: "B", alt: "0-4-0" },
    { uic: "C", alt: "0-6-0" },
    { uic: "D", alt: "0-8-0" },
    { uic: "E", alt: "0-10-0" },
    { uic: "1'C", alt: "2-6-0" },
    { uic: "1'D", alt: "2-8-0" },
    { uic: "1'E", alt: "2-10-0" },
    { uic: "2'C", alt: "4-6-0" },
    { uic: "2'D", alt: "4-8-0" },
    { uic: "1'C1'", alt: "2-6-2" },
    { uic: "1'D1'", alt: "2-8-2" },
    { uic: "2'C1'", alt: "4-6-2" },
    { uic: "2'D1'", alt: "4-8-2" },
    { uic: "1'D2'", alt: "2-8-4" },
    { uic: "2'D2'", alt: "4-8-4" },
  ],
  diesel: [
    { uic: "B", alt: "B" },
    { uic: "C", alt: "C" },
    { uic: "Bo'Bo'", alt: "B-B" },
    { uic: "B'B'", alt: "B-B" },
    { uic: "Co'Co'", alt: "C-C" },
    { uic: "C'C'", alt: "C-C" },
    { uic: "A1A'A1A'", alt: "A1A-A1A" },
    { uic: "1'Co'Co'1'", alt: "1-C-C-1" },
  ],
  electrica: [
    { uic: "Bo'Bo'", alt: "B-B" },
    { uic: "B'B'", alt: "B-B" },
    { uic: "Co'Co'", alt: "C-C" },
    { uic: "B'B'B'", alt: "B-B-B" },
    { uic: "Bo'Bo'Bo'", alt: "B-B-B" },
    { uic: "1'Do1'", alt: "1-D-1" },
    { uic: "1'C'C1'", alt: "1-C-C-1" },
  ],
  hibrida: [
    { uic: "Bo'Bo'", alt: "B-B" },
    { uic: "Co'Co'", alt: "C-C" },
  ],
};

/** From smallest to largest; lists show them in this order, not alphabetically. */
export const SCALES = [
  { id: "Z", label: msg("Z"), ratio: "1:220", gauge: "6,5 mm", color: "var(--sc-z)" },
  { id: "N", label: msg("N"), ratio: "1:160", gauge: "9 mm", color: "var(--sc-n)" },
  { id: "Nm", label: msg("Nm"), ratio: "1:160", gauge: "6,5 mm", color: "var(--sc-n)" },
  { id: "TT", label: msg("TT"), ratio: "1:120", gauge: "12 mm", color: "var(--sc-tt)" },
  { id: "H0", label: msg("H0"), ratio: "1:87", gauge: "16,5 mm", color: "var(--sc-h0)" },
  { id: "H0m", label: msg("H0m"), ratio: "1:87", gauge: "12 mm", color: "var(--sc-h0)" },
  { id: "H0e", label: msg("H0e"), ratio: "1:87", gauge: "9 mm", color: "var(--sc-h0)" },
  { id: "00", label: msg("00"), ratio: "1:76", gauge: "16,5 mm", color: "var(--sc-h0)" },
  { id: "0n30", label: msg("0n30"), ratio: "1:48", gauge: "16,5 mm", color: "var(--sc-0)" },
  { id: "0", label: msg("0"), ratio: "1:43,5", gauge: "32 mm", color: "var(--sc-0)" },
  { id: "0m", label: msg("0m"), ratio: "1:43,5", gauge: "22,5 mm", color: "var(--sc-0)" },
  { id: "1", label: msg("1"), ratio: "1:32", gauge: "45 mm", color: "var(--sc-1)" },
  { id: "G", label: msg("G"), ratio: "1:22,5", gauge: "45 mm", color: "var(--sc-g)" },
] as const;

export const EPOCHS = ["I", "II", "III", "IV", "V", "VI"] as const;

export const MANUFACTURERS = [
  "Märklin",
  "Trix",
  "Minitrix",
  "Roco",
  "Fleischmann",
  "Piko",
  "Arnold",
  "Bemo",
  "Electrotren",
  "Ibertren",
  "Mabar",
  "Rivarossi",
  "Lima",
  "Jouef",
  "ACME",
  "Os.Kar",
  "ESU",
  "Brawa",
  "Liliput",
  "LS Models",
  "Sudexpress",
  "Hornby",
  "Bachmann",
  "Dapol",
  "Kato",
  "Tomix",
  "Mehano",
  "Tillig",
  "Hobbytrain",
  "Kühn",
  "LGB",
  "Atlas",
  "Athearn",
  "Walthers",
  "Lionel",
  "MTH",
  msg("Otro"),
] as const;

export const RAILWAYS = [
  "BR",
  "BVZ",
  "CFL",
  "CP",
  "ČSD",
  "DB",
  "DB AG",
  "DFB",
  "DR",
  "Euskotren",
  "FEVE",
  "FGC",
  "FS",
  "MGB",
  "NS",
  "ÖBB",
  "PKP",
  "RENFE",
  "Renfe Operadora",
  "RhB",
  "SBB",
  "SNCB",
  "SNCF",
  msg("Privada"),
  msg("Otra"),
] as const;

export const WAGON_SUBTYPES = {
  coche: [
    msg("Primera"),
    msg("Segunda"),
    msg("Mixto"),
    msg("Cafetería"),
    msg("Restaurante"),
    msg("Coche cama"),
    msg("Litera"),
    msg("Furgón"),
    msg("Furgón generador"),
    msg("Panorámico"),
  ],
  vagon: [
    msg("Cerrado"),
    msg("Tolva"),
    msg("Plataforma"),
    msg("Cisterna"),
    msg("Frigorífico"),
    msg("Portacontenedores"),
    msg("Portacoches"),
    msg("Bordes altos"),
    msg("Jaula"),
    msg("Grúa / servicio"),
  ],
} as const;

export const PROTOCOLS = ["DCC", "mfx", "Motorola", "Multiprotocolo", "Selectrix", "Otro"] as const;

export const DECODER_BRANDS = [
  "ESU LokSound 5",
  "ESU LokPilot 5",
  "Zimo MX",
  "Zimo MS",
  "Märklin mLD3",
  "Märklin mSD3",
  "Doehler & Haass",
  "Lenz",
  "Uhlenbrock",
  "Piko SmartDecoder",
  "Roco",
  "TCS",
  "Digitrax",
  msg("Otro"),
] as const;

export const INTERFACES = [
  "NEM 651",
  "NEM 652",
  "PluX12",
  "PluX16",
  "PluX22",
  "Next18",
  "21MTC",
  msg("Sin interfaz"),
] as const;

export const ORIGINS = [
  { id: "tienda", label: msg("Tienda física") },
  { id: "online", label: msg("Tienda online") },
  { id: "segunda_mano", label: msg("Segunda mano") },
  { id: "feria", label: msg("Feria / bolsa") },
  { id: "subasta", label: msg("Subasta") },
  { id: "regalo", label: msg("Regalo") },
  { id: "herencia", label: msg("Herencia") },
] as const;

export const CONDITIONS = [
  { id: "nuevo", label: msg("Nuevo") },
  { id: "como_nuevo", label: msg("Como nuevo") },
  { id: "usado", label: msg("Usado") },
  { id: "para_reparar", label: msg("Para reparar") },
  { id: "para_piezas", label: msg("Para piezas") },
] as const;

export const STATUSES = [
  { id: "coleccion", label: msg("En mi colección") },
  { id: "preventa", label: msg("Reserva de compra") },
  { id: "prestada", label: msg("Prestado") },
  { id: "vendida", label: msg("Vendido") },
] as const;

export const EVENT_KINDS = [
  { id: "mantenimiento", label: msg("Mantenimiento") },
  { id: "reparacion", label: msg("Reparación") },
  { id: "digitalizacion", label: msg("Digitalización") },
  { id: "ubicacion", label: msg("Ubicación") },
  { id: "otro", label: msg("Otro") },
] as const;

export const COUPLERS = [
  "NEM 362",
  msg("NEM 362 con cinemática"),
  "Märklin Relex",
  "Kadee",
  "Rapido",
  msg("Tornillo"),
  "Roco",
  "Bemo",
  "Fleischmann",
  msg("Otro"),
] as const;

export const DEFAULT_FUNCTIONS: { key: string; label: string }[] = [
  { key: "F0", label: msg("Luces") },
  { key: "F1", label: msg("Sonido motor") },
  { key: "F2", label: msg("Bocina larga") },
  { key: "F3", label: msg("Bocina corta") },
  { key: "F4", label: msg("Compresor") },
];

export const FREE_PLAN_LIMIT = 100;

export function labelOf<T extends { id: string; label: string }>(list: readonly T[], id?: string | null) {
  return list.find((x) => x.id === id)?.label ?? id ?? "";
}

export function scaleInfo(id?: string | null) {
  return SCALES.find((s) => s.id === id);
}
