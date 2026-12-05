"use client";

// One component per wizard step. Each gets the form plus the setters it needs.

import { useState, type Dispatch, type SetStateAction } from "react";
import dynamic from "next/dynamic";
import { Cpu, Gauge, ImagePlus, TriangleAlert } from "lucide-react";
import {
  CONDITIONS,
  COUPLERS,
  DECODER_BRANDS,
  EPOCHS,
  INTERFACES,
  KINDS,
  MANUFACTURERS,
  ORIGINS,
  PROTOCOLS,
  RAILWAYS,
  SCALES,
  STATUSES,
  TRACTIONS,
  WAGON_SUBTYPES,
  WHEEL_ARRANGEMENTS,
  type Traction,
} from "@/lib/catalog";
import type { ItemDetails } from "@/lib/types";
import { DEMO_UPLOAD_NOTE, useIsDemo } from "@/components/demo-context";
import { KIND_ICONS, field, Label } from "@/components/ui";
import { HelpLabel } from "@/components/help";
import { HELP } from "@/lib/help";
import type { ItemPayload } from "@/app/(app)/anadir/actions";
import { Choice, FunctionsEditor, PhotoThumb, Toggle } from "./fields";
import { WheelPicker } from "./wheel-picker";
import { ComboBox, SelectBox } from "@/components/listbox";
import { DateField } from "@/components/date-field";
import { useT } from "@/lib/i18n/client";
import { usePricesShown } from "@/components/prices-context";

// The framing window is a closed dialog until a photo is picked, so its code can arrive
// after the step shows instead of with the rest of the form.
const PhotoCropper = dynamic(() => import("./photo-cropper").then((m) => m.PhotoCropper), { ssr: false });

export type StepProps = {
  form: ItemPayload;
  setForm: Dispatch<SetStateAction<ItemPayload>>;
  set: <K extends keyof ItemPayload>(key: K, value: ItemPayload[K]) => void;
  setD: <K extends keyof ItemDetails>(key: K, value: ItemDetails[K]) => void;
};

export const isTractor = (kind: string) => kind === "locomotora" || kind === "automotor";

// Coaches and wagons have no traction or decoder, so those get cleared when switching to them.
export function StepKind({ form, setForm }: StepProps) {
  const t = useT();
  return (
    <>
      <p className="text-fg2">{t("Las siguientes preguntas se adaptan a lo que elijas.")}</p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {KINDS.map((k) => {
          const Icon = KIND_ICONS[k.id];
          const on = form.kind === k.id;
          return (
            <button
              key={k.id}
              onClick={() =>
                setForm((f) =>
                  isTractor(k.id) ? { ...f, kind: k.id } : { ...f, kind: k.id, traction: null, system: null },
                )
              }
              aria-pressed={on}
              className={`press flex flex-col items-start gap-2 rounded-xl border p-4 text-left ${on ? "border-amb bg-amb2" : "border-ln2 bg-s3 hover:border-fg3"}`}
            >
              <Icon className={`h-7 w-7 ${on ? "text-ambtx" : "text-fg2"}`} strokeWidth={1.5} />
              <span className="text-[18px] font-semibold">{t(k.label)}</span>
              <span className="text-[17px] text-fg3">{t(k.hint)}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}

export function StepTraction({ form, setForm, setD }: StepProps) {
  const t = useT();
  const kind = form.kind;
  return (
    <>
      <p className="text-fg2">
        {t("¿Cómo se mueve el tren real? Solo te preguntamos lo que tiene sentido para ese tipo.")}
      </p>
      <Choice
        options={TRACTIONS.map((t) => ({ id: t.id, label: t.label }))}
        value={form.traction ?? ""}
        onChange={(v) =>
          setForm((f) => {
            // Keep the wheel arrangement if the new traction also has it (Bo'Bo' is diesel and electric)
            const wa = f.details.wheelArrangement;
            const keep = wa && WHEEL_ARRANGEMENTS[v as Traction]?.some((w) => w.uic === wa);
            return { ...f, traction: v, details: { ...f.details, wheelArrangement: keep ? wa : undefined } };
          })
        }
        big
      />
      <div>
        <HelpLabel
          htmlFor="wa"
          hint={!form.traction ? "UIC" : form.traction === "vapor" ? "UIC · Whyte" : "UIC · AAR"}
          help={HELP.wheelArrangement}
        >
          {t("Rodaje")}
        </HelpLabel>
        <WheelPicker
          id="wa"
          traction={(form.traction as Traction | null) || null}
          value={form.details.wheelArrangement}
          onChange={(v, traction) =>
            setForm((f) => ({
              ...f,
              // The arrangement was picked under a traction tab, so that is how the engine moves
              traction: traction ?? f.traction,
              details: { ...f.details, wheelArrangement: v },
            }))
          }
        />
      </div>
      {form.traction === "vapor" && (
        <div className="flex flex-col gap-2">
          <Toggle label={t("Con ténder")} value={form.details.tender} onChange={(v) => setD("tender", v)} />
          <Toggle
            label={t("Generador de humo")}
            value={form.details.smokeGenerator}
            onChange={(v) => setD("smokeGenerator", v)}
          />
        </div>
      )}
      {(form.traction === "diesel" || form.traction === "hibrida") && (
        <div>
          <Label>{t("Transmisión")}</Label>
          <Choice
            options={[
              { id: "electrica", label: t("Eléctrica") },
              { id: "hidraulica", label: t("Hidráulica") },
              { id: "mecanica", label: t("Mecánica") },
            ]}
            value={form.details.transmission ?? ""}
            onChange={(v) => setD("transmission", v as ItemDetails["transmission"])}
          />
        </div>
      )}
      {form.traction === "electrica" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="panto">{t("Pantógrafos")}</Label>
            <input
              id="panto"
              type="number"
              min={0}
              max={4}
              className={field}
              value={form.details.pantographs ?? ""}
              onChange={(e) => setD("pantographs", e.target.value ? Number(e.target.value) : undefined)}
            />
          </div>
          <div className="flex items-end">
            <Toggle
              label={t("Toma de corriente por catenaria")}
              value={form.details.catenaryPickup}
              onChange={(v) => setD("catenaryPickup", v)}
            />
          </div>
        </div>
      )}
      {kind === "automotor" && (
        <div className="max-w-[200px]">
          <Label htmlFor="units">{t("Número de coches")}</Label>
          <input
            id="units"
            type="number"
            min={1}
            max={20}
            className={field}
            value={form.details.units ?? ""}
            onChange={(e) => setD("units", e.target.value ? Number(e.target.value) : undefined)}
          />
        </div>
      )}
    </>
  );
}

export function StepRolling({ form, setD }: StepProps) {
  const t = useT();
  const kind = form.kind;
  return (
    <>
      <Choice
        options={WAGON_SUBTYPES[kind as "coche" | "vagon"].map((w) => ({ id: w, label: w }))}
        value={form.details.wagonSubtype ?? ""}
        onChange={(v) => setD("wagonSubtype", v)}
      />
      <div className="flex flex-col gap-2">
        <Toggle
          label={t("Iluminación interior")}
          value={form.details.interiorLighting}
          onChange={(v) => setD("interiorLighting", v)}
        />
        <Toggle
          label={t("Cinemática de enganche corto")}
          value={form.details.closeCoupling}
          onChange={(v) => setD("closeCoupling", v)}
        />
      </div>
      {kind === "coche" && (
        <div>
          <Label htmlFor="annotations">{t("Anotaciones")}</Label>
          <textarea
            id="annotations"
            rows={4}
            maxLength={2000}
            className={`${field} h-auto py-2.5`}
            value={form.details.annotations ?? ""}
            onChange={(e) => setD("annotations", e.target.value)}
          />
        </div>
      )}
    </>
  );
}

type Address = { id: string; name: string; address: number };

export function StepSystem({
  form,
  setForm,
  set,
  setD,
  addresses,
  itemId,
}: StepProps & { addresses: Address[]; itemId?: string }) {
  const t = useT();
  // Another piece already using this DCC address?
  const conflict =
    form.system === "digital" && form.dcc_address
      ? addresses.find((a) => a.address === Number(form.dcc_address) && a.id !== itemId)
      : undefined;
  const freeAddress = () => {
    const used = new Set(addresses.map((a) => a.address));
    let n = Number(form.dcc_address) || 3;
    while (used.has(n) && n < 10239) n++;
    return n;
  };

  return (
    <>
      <p className="text-fg2">{t("¿Tu modelo lleva decoder? Si no lo sabes, elige Analógico y cámbialo más tarde.")}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {[
          { id: "digital", label: t("Digital"), hint: t("Decoder, dirección, funciones, sonido"), icon: Cpu },
          { id: "analogico", label: t("Analógico"), hint: t("Corriente continua o alterna, sin decoder"), icon: Gauge },
        ].map((o) => (
          <button
            key={o.id}
            onClick={() => setForm((f) => ({ ...f, system: o.id }))}
            aria-pressed={form.system === o.id}
            className={`flex items-center gap-4 rounded-xl border p-4 text-left ${form.system === o.id ? "border-amb bg-amb2" : "border-ln2 bg-s3 hover:border-fg3"}`}
          >
            <o.icon className={`h-8 w-8 ${form.system === o.id ? "text-ambtx" : "text-fg2"}`} strokeWidth={1.5} />
            <span>
              <span className="block text-[18px] font-semibold">{o.label}</span>
              <span className="text-[17px] text-fg3">{o.hint}</span>
            </span>
          </button>
        ))}
      </div>

      {form.system === "digital" && (
        <>
          <div>
            <HelpLabel help={HELP.protocol}>{t("Protocolo")}</HelpLabel>
            <ProtocolField value={form.details.protocol} onChange={(v) => setD("protocol", v ?? "")} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <HelpLabel help={HELP.decoder}>{t("Decoder")}</HelpLabel>
              <Choice
                options={[
                  { id: "fabrica", label: t("De fábrica") },
                  { id: "instalado", label: t("Instalado después") },
                ]}
                value={form.details.decoderOrigin ?? ""}
                onChange={(v) => setD("decoderOrigin", v as "fabrica" | "instalado")}
              />
            </div>
            <div>
              <Label htmlFor="decoder">{t("Marca y modelo")}</Label>
              <ComboBox
                id="decoder"
                value={form.details.decoder ?? ""}
                onChange={(v) => setD("decoder", v)}
                placeholder={t("p. ej. ESU LokSound 5")}
                options={DECODER_BRANDS.map((d) => ({ value: d, label: t(d), last: d === "Otro" }))}
              />
            </div>
            <div>
              <HelpLabel htmlFor="addr" hint="1 – 10239" help={HELP.address}>
                {t("Dirección digital")}
              </HelpLabel>
              <input
                id="addr"
                inputMode="numeric"
                className={`${field} font-mono`}
                value={form.dcc_address}
                onChange={(e) => set("dcc_address", e.target.value.replace(/\D/g, "").slice(0, 5))}
                placeholder={t("p. ej. 3")}
              />
            </div>
            <div>
              <Label htmlFor="fw">{t("Firmware")}</Label>
              <input
                id="fw"
                className={`${field} font-mono`}
                value={form.details.firmware ?? ""}
                onChange={(e) => setD("firmware", e.target.value)}
                placeholder={t("p. ej. 5.10.172")}
              />
            </div>
          </div>
          {conflict && (
            <div
              role="alert"
              className="flex flex-wrap items-center gap-3 rounded-lg border border-red/40 bg-red2 p-3 text-red"
            >
              <TriangleAlert className="h-5 w-5 flex-none" />
              <span className="flex-1">
                {t("La dirección {n} ya la usa {name}.", { n: form.dcc_address, name: conflict.name })}
              </span>
              <button
                onClick={() => set("dcc_address", String(freeAddress()))}
                className="rounded-lg border border-red/50 px-3 py-1.5 font-medium hover:bg-red2"
              >
                {t("Usar {n} (libre)", { n: freeAddress() })}
              </button>
            </div>
          )}
          <div className="flex flex-col gap-2 rounded-lg border border-ln bg-s3 p-3">
            <div className="flex flex-wrap items-center gap-3">
              <Toggle label={t("Sonido")} value={form.details.sound} onChange={(v) => setD("sound", v)} />
              {form.details.sound && (
                <input
                  aria-label={t("Altavoz")}
                  className={`${field} h-10 max-w-[240px]`}
                  value={form.details.speaker ?? ""}
                  onChange={(e) => setD("speaker", e.target.value)}
                  placeholder={t("Altavoz, p. ej. Sugar Cube")}
                />
              )}
            </div>
            <Toggle label={t("RailCom")} value={form.details.railcom} onChange={(v) => setD("railcom", v)} />
          </div>
          <FunctionsEditor value={form.details.functions ?? []} onChange={(v) => setD("functions", v)} />
        </>
      )}

      {form.system === "analogico" && (
        <>
          <div>
            <HelpLabel help={HELP.current}>{t("Corriente")}</HelpLabel>
            <Choice
              options={[
                { id: "dc", label: t("Continua · 2 carriles") },
                { id: "ac", label: t("Alterna · 3 carriles (Märklin)") },
              ]}
              value={form.details.current ?? ""}
              onChange={(v) => setD("current", v as "dc" | "ac")}
            />
          </div>
          <div className="flex flex-col gap-3 rounded-lg border border-ln bg-s3 p-3">
            <Toggle
              label={t("Preparada para digital")}
              value={form.details.digitalReady}
              onChange={(v) => setD("digitalReady", v)}
            />
            {form.details.digitalReady && (
              <div>
                <HelpLabel help={HELP.interface}>{t("Interfaz")}</HelpLabel>
                <Choice
                  options={INTERFACES.map((i) => ({ id: i, label: i }))}
                  value={form.details.interface ?? ""}
                  onChange={(v) => setD("interface", v)}
                  mono
                />
              </div>
            )}
            <Toggle
              label={t("Luces direccionales")}
              value={form.details.directionalLights}
              onChange={(v) => setD("directionalLights", v)}
            />
          </div>
        </>
      )}
    </>
  );
}

export function StepIdentity({ form, set, setD }: StepProps) {
  const t = useT();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <Label htmlFor="mf" hint={t("obligatorio")}>
          {t("Fabricante")}
        </Label>
        <ComboBox
          id="mf"
          value={form.manufacturer}
          onChange={(v) => set("manufacturer", v)}
          placeholder={t("p. ej. Roco")}
          options={MANUFACTURERS.map((m) => ({ value: m, label: t(m), last: m === "Otro" }))}
        />
      </div>
      <div>
        <HelpLabel htmlFor="ref" help={HELP.catalogRef}>
          {t("Referencia de catálogo")}
        </HelpLabel>
        <input
          id="ref"
          className={`${field} font-mono`}
          value={form.catalog_ref}
          onChange={(e) => set("catalog_ref", e.target.value)}
          placeholder={t("p. ej. 73845")}
        />
      </div>
      <div className="sm:col-span-2">
        <HelpLabel hint="obligatorio" help={HELP.scale}>
          {t("Escala")}
        </HelpLabel>
        <Choice
          options={SCALES.map((s) => ({ id: s.id, label: `${s.label} · ${s.ratio}` }))}
          value={form.scale}
          onChange={(v) => set("scale", v)}
          mono
        />
      </div>
      <div className="sm:col-span-2">
        <Label htmlFor="name" hint={t("si lo dejas vacío lo creamos con la compañía y la matrícula")}>
          {t("Nombre")}
        </Label>
        <input
          id="name"
          className={field}
          value={form.name}
          onChange={(e) => set("name", e.target.value)}
          placeholder={t("p. ej. RENFE 333.014 «Talgo»")}
        />
      </div>
      <div>
        <Label htmlFor="rw">{t("Compañía")}</Label>
        <ComboBox
          id="rw"
          value={form.railway}
          onChange={(v) => set("railway", v)}
          placeholder={t("p. ej. RENFE")}
          options={RAILWAYS.map((r) => ({ value: r, label: t(r), last: r === "Otra" }))}
        />
      </div>
      <div>
        <HelpLabel htmlFor="road" help={HELP.roadNumber}>
          {t("Serie y número (matrícula)")}
        </HelpLabel>
        <input
          id="road"
          className={`${field} font-mono`}
          value={form.road_number}
          onChange={(e) => set("road_number", e.target.value)}
          placeholder={t("p. ej. 333.014")}
        />
      </div>
      <div className="sm:col-span-2">
        <HelpLabel help={HELP.epoch}>{t("Época")}</HelpLabel>
        <Choice
          options={EPOCHS.map((e) => ({ id: e, label: e }))}
          value={form.epoch}
          onChange={(v) => set("epoch", v === form.epoch ? "" : v)}
          mono
        />
      </div>
      <div>
        <Label htmlFor="livery">{t("Librea / decoración")}</Label>
        <input
          id="livery"
          className={field}
          value={form.details.livery ?? ""}
          onChange={(e) => setD("livery", e.target.value)}
          placeholder={t("p. ej. Gris y amarillo Talgo")}
        />
      </div>
      <div>
        <HelpLabel htmlFor="coupler" help={HELP.coupler}>
          {t("Enganche")}
        </HelpLabel>
        <CouplerField value={form.details.coupler} onChange={(v) => setD("coupler", v)} />
      </div>
      <div>
        <Label htmlFor="year">{t("Año del modelo")}</Label>
        <input
          id="year"
          inputMode="numeric"
          className={field}
          value={form.details.modelYear ?? ""}
          onChange={(e) =>
            setD("modelYear", e.target.value ? Number(e.target.value.replace(/\D/g, "").slice(0, 4)) : undefined)
          }
          placeholder={t("p. ej. 2019")}
        />
      </div>
      <div>
        <Label htmlFor="len" hint={t("entre topes")}>
          {t("Longitud (mm)")}
        </Label>
        <input
          id="len"
          inputMode="numeric"
          className={field}
          value={form.details.lengthMm ?? ""}
          onChange={(e) =>
            setD("lengthMm", e.target.value ? Number(e.target.value.replace(/\D/g, "").slice(0, 5)) : undefined)
          }
          placeholder={t("p. ej. 241")}
        />
      </div>
      <div>
        <HelpLabel htmlFor="ean" help={HELP.ean}>
          {t("Código EAN")}
        </HelpLabel>
        <input
          id="ean"
          inputMode="numeric"
          className={`${field} font-mono`}
          value={form.details.ean ?? ""}
          onChange={(e) => setD("ean", e.target.value.replace(/\D/g, "").slice(0, 14))}
        />
      </div>
      <div>
        <Label htmlFor="ltd" hint={t("p. ej. 123/500")}>
          {t("Edición limitada")}
        </Label>
        <input
          id="ltd"
          className={field}
          value={form.details.limitedEdition ?? ""}
          onChange={(e) => setD("limitedEdition", e.target.value)}
        />
      </div>
    </div>
  );
}

// Same idea for the protocol: "Otro" opens a box and what's typed is saved as the protocol.
function ProtocolField({ value, onChange }: { value?: string; onChange: (v: string | undefined) => void }) {
  const t = useT();
  const known = (v?: string) => !!v && (PROTOCOLS as readonly string[]).includes(v) && v !== "Otro";
  const [other, setOther] = useState(() => !!value && !known(value));
  return (
    <div className="flex flex-col gap-2">
      <Choice
        options={PROTOCOLS.map((p) => ({ id: p, label: p === "Otro" ? t("Otro") : p }))}
        value={other ? "Otro" : (value ?? "")}
        onChange={(v) => {
          setOther(v === "Otro");
          onChange(v === "Otro" ? (known(value) ? undefined : value) : v);
        }}
      />
      {other && (
        <input
          aria-label={t("¿Qué protocolo?")}
          className={field}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value || undefined)}
          placeholder={t("Escribe cuál")}
          autoFocus
        />
      )}
    </div>
  );
}

// "Otro" opens a box to type the coupler; what's typed is saved as the coupler itself.
function CouplerField({ value, onChange }: { value?: string; onChange: (v: string | undefined) => void }) {
  const t = useT();
  const known = (v?: string) => !!v && (COUPLERS as readonly string[]).includes(v) && v !== "Otro";
  const [other, setOther] = useState(() => !!value && !known(value));
  return (
    <div className="flex flex-col gap-2">
      <SelectBox
        id="coupler"
        placeholder={t("Sin indicar")}
        value={other ? "Otro" : (value ?? "")}
        onChange={(v) => {
          setOther(v === "Otro");
          onChange(v === "Otro" ? (known(value) ? undefined : value) : v || undefined);
        }}
        options={COUPLERS.map((c) => ({ value: c, label: t(c), last: c === "Otro" }))}
      />
      {other && (
        <input
          aria-label={t("¿Qué enganche?")}
          className={field}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value || undefined)}
          placeholder={t("Escribe cuál")}
          autoFocus
        />
      )}
    </div>
  );
}

export function StepPurchase({ form, set, setD }: StepProps) {
  const t = useT();
  // With prices hidden the fields go away, but what was saved stays in the form untouched.
  const showPrices = usePricesShown();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {showPrices && (
        <div>
          <Label htmlFor="price">{t("Precio de compra (€)")}</Label>
          <input
            id="price"
            inputMode="decimal"
            className={field}
            value={form.purchase_price}
            onChange={(e) => set("purchase_price", e.target.value)}
            placeholder={t("p. ej. 289")}
          />
        </div>
      )}
      <div>
        <Label htmlFor="pdate">{t("Fecha de compra")}</Label>
        <DateField id="pdate" value={form.purchase_date} onChange={(v) => set("purchase_date", v)} />
      </div>
      <div className="sm:col-span-2">
        <Label>{t("Origen")}</Label>
        <Choice
          options={ORIGINS.map((o) => ({ id: o.id, label: o.label }))}
          value={form.details.origin ?? ""}
          onChange={(v) => setD("origin", v)}
        />
      </div>
      <div>
        <Label htmlFor="seller">{t("Tienda o vendedor")}</Label>
        <input
          id="seller"
          className={field}
          value={form.details.seller ?? ""}
          onChange={(e) => setD("seller", e.target.value)}
          placeholder={t("p. ej. Trenes Ibéricos")}
        />
      </div>
      {showPrices && (
        <div>
          <Label htmlFor="value" hint={t("opcional")}>
            {t("Valor estimado actual (€)")}
          </Label>
          <input
            id="value"
            inputMode="decimal"
            className={field}
            value={form.estimated_value}
            onChange={(e) => set("estimated_value", e.target.value)}
          />
        </div>
      )}
      <div className="sm:col-span-2">
        <Label>{t("Estado del artículo")}</Label>
        <Choice
          options={CONDITIONS.map((c) => ({ id: c.id, label: c.label }))}
          value={form.condition}
          onChange={(v) => set("condition", v)}
        />
      </div>
      <div className="flex flex-col gap-2 sm:col-span-2">
        <Toggle label={t("Caja original")} value={form.details.hasBox} onChange={(v) => setD("hasBox", v)} />
        <Toggle
          label={t("Instrucciones / documentación")}
          value={form.details.hasInstructions}
          onChange={(v) => setD("hasInstructions", v)}
        />
      </div>
      <div className="sm:col-span-2">
        <Label>{t("¿Dónde lo tienes?")}</Label>
        <Choice
          options={STATUSES.map((s) => ({ id: s.id, label: s.label }))}
          value={form.status}
          onChange={(v) => set("status", v)}
        />
      </div>
    </div>
  );
}

export type PhotoState = {
  keptPhotos: { id: string; path: string; url: string }[];
  setKeptPhotos: Dispatch<SetStateAction<{ id: string; path: string; url: string }[]>>;
  newPhotos: NewPhoto[];
  setNewPhotos: Dispatch<SetStateAction<NewPhoto[]>>;
};

/** A photo picked in this session: `file` is the framed one, `source` the original to frame again. */
export type NewPhoto = { file: File; url: string; source: File };

export function StepPhotos({ form, set, keptPhotos, setKeptPhotos, newPhotos, setNewPhotos }: StepProps & PhotoState) {
  const t = useT();
  const isDemo = useIsDemo();
  // Photos waiting to be framed, one at a time. `replace` = framing again a photo already added.
  const [queue, setQueue] = useState<{ source: File; replace?: string }[]>([]);
  const [batch, setBatch] = useState(0);
  const current = queue[0];
  const next = () => setQueue((q) => q.slice(1));
  const room = 8 - keptPhotos.length - newPhotos.length - queue.length;
  return (
    <>
      <PhotoCropper
        file={current?.source ?? null}
        position={{ n: batch - queue.length + 1, total: batch }}
        onSkip={next}
        onDone={(file) => {
          const url = URL.createObjectURL(file);
          const replace = current?.replace;
          setNewPhotos((ps) => {
            if (!replace) return [...ps, { file, url, source: current!.source }];
            URL.revokeObjectURL(replace);
            return ps.map((p) => (p.url === replace ? { file, url, source: p.source } : p));
          });
          next();
        }}
      />
      <div>
        <Label>{t("Fotos")}</Label>
        <p className="mb-3 text-[17px] text-fg3">
          {t("La primera es la portada. Al añadirlas eliges cómo encuadrarlas; se reducen antes de subirlas.")}
        </p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {keptPhotos.map((p, i) => (
            <PhotoThumb
              key={p.id}
              url={p.url}
              first={i === 0}
              onRemove={() => setKeptPhotos((ps) => ps.filter((x) => x.id !== p.id))}
            />
          ))}
          {newPhotos.map((p, i) => (
            <PhotoThumb
              key={p.url}
              url={p.url}
              first={keptPhotos.length === 0 && i === 0}
              onCrop={() => {
                setBatch(1);
                setQueue([{ source: p.source, replace: p.url }]);
              }}
              onRemove={() => {
                URL.revokeObjectURL(p.url);
                setNewPhotos((ps) => ps.filter((x) => x.url !== p.url));
              }}
            />
          ))}
          {isDemo && keptPhotos.length + newPhotos.length < 8 && (
            <p className="flex aspect-[4/3] items-center justify-center rounded-lg border border-dashed border-ln2 bg-s3 p-3 text-center text-[16px] text-fg3">
              {t(DEMO_UPLOAD_NOTE)}
            </p>
          )}
          {!isDemo && room > 0 && (
            <label className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-ln2 bg-s3 text-fg2 hover:border-amb hover:text-ambtx">
              <ImagePlus className="h-7 w-7" strokeWidth={1.5} />
              <span className="text-[17px]">{t("Añadir fotos")}</span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                onChange={(e) => {
                  const files = [...(e.target.files ?? [])].slice(0, room);
                  e.target.value = "";
                  if (!files.length) return;
                  setBatch(files.length);
                  setQueue(files.map((source) => ({ source })));
                }}
              />
            </label>
          )}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="loc">{t("Ubicación en casa")}</Label>
          <input
            id="loc"
            className={field}
            value={form.location}
            onChange={(e) => set("location", e.target.value)}
            placeholder={t("p. ej. Salón › Vitrina 1 › Estante 2")}
          />
        </div>
        <div>
          <Label htmlFor="tags" hint={t("separadas por comas")}>
            {t("Etiquetas")}
          </Label>
          <input
            id="tags"
            className={field}
            value={form.tags}
            onChange={(e) => set("tags", e.target.value)}
            placeholder={t("p. ej. Talgo, Sonido, Favorita")}
          />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="notes">{t("Notas")}</Label>
          <textarea
            id="notes"
            rows={4}
            className={`${field} h-auto py-2.5`}
            value={form.notes}
            onChange={(e) => set("notes", e.target.value)}
          />
        </div>
      </div>
    </>
  );
}
