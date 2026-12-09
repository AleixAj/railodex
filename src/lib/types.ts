import type { Kind, Traction } from "./catalog";

/** Fields that depend on the kind of piece. Stored in items.details (jsonb). */
export type ItemDetails = {
  // Traction
  wheelArrangement?: string;
  tender?: boolean;
  smokeGenerator?: boolean;
  transmission?: "electrica" | "hidraulica" | "mecanica";
  pantographs?: number;
  catenaryPickup?: boolean;
  units?: number;
  wagonSubtype?: string;
  /** Free notes for passenger coaches, asked in the Clase step. */
  annotations?: string;
  interiorLighting?: boolean;
  closeCoupling?: boolean;
  // Digital
  protocol?: string;
  decoderOrigin?: "fabrica" | "instalado";
  decoder?: string;
  sound?: boolean;
  speaker?: string;
  railcom?: boolean;
  firmware?: string;
  functions?: { key: string; label: string }[];
  /** Decoder settings written to it (see lib/cvs.ts). */
  cvs?: { cv: number; value: number; note?: string }[];
  // Analogue
  current?: "dc" | "ac";
  digitalReady?: boolean;
  interface?: string;
  directionalLights?: boolean;
  // Identification
  livery?: string;
  modelYear?: number;
  ean?: string;
  lengthMm?: number;
  limitedEdition?: string;
  coupler?: string;
  // Purchase
  origin?: string;
  seller?: string;
  hasBox?: boolean;
  hasInstructions?: boolean;
};

export type Item = {
  id: string;
  user_id: string;
  kind: Kind;
  traction: Traction | null;
  system: "digital" | "analogico" | null;
  name: string;
  manufacturer: string;
  catalog_ref: string | null;
  scale: string;
  epoch: string | null;
  railway: string | null;
  road_number: string | null;
  dcc_address: number | null;
  condition: string | null;
  status: string;
  purchase_price: number | null;
  estimated_value: number | null;
  currency: string;
  purchase_date: string | null;
  location: string | null;
  /** Shelf in the 3D storeroom (all three or none). Missing until the almacen_3d migration runs. */
  shelf_rack?: number | null;
  shelf_bay?: number | null;
  shelf_level?: number | null;
  /** Box (set) it came in. Missing until the papelera_cajas_horas migration runs. */
  box_id?: string | null;
  tags: string[];
  notes: string | null;
  details: ItemDetails;
  created_at: string;
  updated_at: string;
  // Only there when the query embeds it: select("..., item_photos(path, position)")
  item_photos?: { path: string; position: number }[];
};

export type ItemPhoto = { id: string; item_id: string; path: string; position: number };

export type ItemEvent = {
  id: string;
  item_id: string;
  happened_on: string;
  kind: string;
  title: string;
  cost: number | null;
  notes: string | null;
};

export type ItemLoan = {
  id: string;
  item_id: string;
  borrower: string;
  contact: string | null;
  lent_on: string;
  due_on: string | null;
  returned_on: string | null;
  notes: string | null;
};

export type ItemDocument = {
  id: string;
  item_id: string;
  path: string;
  name: string;
  mime: string;
  size_bytes: number;
  created_at: string;
};

export type ItemRun = {
  id: string;
  item_id: string;
  ran_on: string;
  minutes: number;
  notes: string | null;
};
