import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { photoSrc } from "@/lib/photos";
import { isUuid } from "@/lib/ids";
import { CONDITIONS, KINDS, ORIGINS, TRACTIONS, labelOf, scaleInfo } from "@/lib/catalog";
import { money, shortDate } from "@/lib/format";
import { TIME_ZONE, todayISO } from "@/lib/dates";
import type { Item } from "@/lib/types";
import { PhotoBox, btn } from "@/components/ui";
import { PrintButton } from "@/components/print-button";
import { getT } from "@/lib/i18n/server";
import { pricesShown } from "@/lib/prices";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Ficha para imprimir") };
}

// One piece on one sheet, to keep in its box or hand over with it.
export default async function ImprimirFichaPage({ params }: PageProps<"/coleccion/[id]/imprimir">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { supabase } = await requireUser();
  const t = await getT();
  const { locale } = t;
  const showPrices = await pricesShown();
  const { data } = await supabase
    .from("items")
    .select("*, item_photos(path, position), item_events(happened_on, title)")
    .eq("id", id)
    .order("position", { referencedTable: "item_photos" })
    .order("happened_on", { referencedTable: "item_events", ascending: false })
    .maybeSingle();
  const item = data as (Item & { item_events: { happened_on: string; title: string }[] }) | null;
  if (!item) notFound();

  const d = item.details ?? {};
  const photo = item.item_photos?.[0];
  const scale = scaleInfo(item.scale);
  const yesNo = (v?: boolean) => (v === undefined ? undefined : v ? t("Sí") : t("No"));
  const kind = [t(labelOf(KINDS, item.kind)), item.traction ? t(labelOf(TRACTIONS, item.traction)).toLowerCase() : ""]
    .filter(Boolean)
    .join(" ");

  const sections: { title: string; rows: [string, string | undefined | null][] }[] = [
    {
      title: t("Identificación"),
      rows: [
        [t("Fabricante"), item.manufacturer],
        [t("Referencia"), item.catalog_ref],
        [t("Escala"), scale ? `${scale.label} · ${scale.ratio} · ${scale.gauge}` : item.scale],
        [t("Tipo"), kind],
        [t("Año del modelo"), d.modelYear?.toString()],
        [t("EAN"), d.ean],
        [t("Edición limitada"), d.limitedEdition],
        [t("Longitud"), d.lengthMm ? `${d.lengthMm} mm` : undefined],
        [t("Enganche"), d.coupler && t(d.coupler)],
      ],
    },
    {
      title: t("El tren real"),
      rows: [
        [t("Compañía"), item.railway],
        [t("Matrícula"), item.road_number],
        [t("Época"), item.epoch],
        [t("Librea"), d.livery],
        [t("Rodaje"), d.wheelArrangement],
      ],
    },
    {
      title: t("Sistema"),
      rows:
        item.system === "digital"
          ? [
              [t("Sistema"), `${t("Digital")}${d.protocol ? ` · ${t(d.protocol)}` : ""}`],
              [t("Dirección"), item.dcc_address?.toString()],
              [t("Decoder"), d.decoder],
              [t("Sonido"), yesNo(d.sound)],
              [t("RailCom"), yesNo(d.railcom)],
            ]
          : item.system === "analogico"
            ? [
                [t("Sistema"), `${t("Analógico")} · ${d.current === "ac" ? t("alterna") : t("continua")}`],
                [
                  t("Preparada para digital"),
                  d.digitalReady ? `${t("Sí")}${d.interface ? ` · ${t(d.interface)}` : ""}` : t("No"),
                ],
              ]
            : [[t("Sistema"), undefined]],
    },
    {
      title: t("Compra y estado"),
      rows: [
        [t("Fecha de compra"), item.purchase_date ? shortDate(item.purchase_date, locale) : undefined],
        ...((showPrices
          ? [
              [
                t("Precio"),
                item.purchase_price !== null ? money(item.purchase_price, locale, item.currency) : undefined,
              ],
              [
                t("Valor estimado"),
                item.estimated_value !== null ? money(item.estimated_value, locale, item.currency) : undefined,
              ],
            ]
          : []) as [string, string | undefined][]),
        [t("Origen"), d.origin ? t(labelOf(ORIGINS, d.origin)) : undefined],
        [t("Tienda / vendedor"), d.seller],
        [t("Estado"), item.condition ? t(labelOf(CONDITIONS, item.condition)) : undefined],
        [t("Caja original"), yesNo(d.hasBox)],
        [t("Instrucciones"), yesNo(d.hasInstructions)],
        [t("Ubicación"), item.location],
      ],
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <Link href={`/coleccion/${item.id}`} className={btn.ghost}>
          <ChevronLeft className="h-5 w-5" /> {t("Volver a la ficha")}
        </Link>
        <p className="mr-auto text-fg3">{t("Cabe en una hoja. Para un PDF, elige «Guardar como PDF» al imprimir.")}</p>
        <PrintButton label="Imprimir o guardar PDF" />
      </div>

      <article className="mx-auto w-full max-w-[820px] rounded-xl border border-ln bg-white p-6 text-black sm:p-8 print:max-w-none print:rounded-none print:border-0 print:p-0">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-black pb-4">
          <div className="min-w-0 flex-1">
            <p className="text-[15px] text-neutral-500">{t("Railodex · Ficha del artículo")}</p>
            <h1 className="font-display text-[30px] font-bold leading-tight">{item.name}</h1>
            <p className="text-[17px] text-neutral-700">
              {[item.manufacturer, item.catalog_ref].filter(Boolean).join(" ")}
              {item.railway ? ` · ${item.railway}` : ""}
            </p>
          </div>
          <p className="font-mono text-[14px] text-neutral-500">
            {t("Impresa el {date}", { date: shortDate(todayISO(TIME_ZONE), locale) })}
          </p>
        </header>

        {photo && (
          <div className="mt-5 aspect-[2/1] overflow-hidden rounded-lg border border-neutral-300">
            <PhotoBox src={photoSrc(photo.path)} alt={item.name} kind={item.kind} priority />
          </div>
        )}

        <div className="mt-5 grid gap-x-8 gap-y-5 sm:grid-cols-2 print:grid-cols-2">
          {sections.map((s) => (
            <section key={s.title} className="break-inside-avoid">
              <h2 className="border-b border-neutral-300 pb-1 text-[17px] font-bold">{s.title}</h2>
              <dl className="mt-2 flex flex-col gap-1 text-[15px]">
                {s.rows
                  .filter(([, v]) => v)
                  .map(([label, value]) => (
                    <div key={label} className="flex justify-between gap-4">
                      <dt className="text-neutral-600">{label}</dt>
                      <dd className="text-right font-medium">{value}</dd>
                    </div>
                  ))}
                {s.rows.every(([, v]) => !v) && <p className="text-neutral-500">{t("Sin datos.")}</p>}
              </dl>
            </section>
          ))}
        </div>

        {item.system === "digital" && d.functions && d.functions.length > 0 && (
          <section className="mt-5 break-inside-avoid">
            <h2 className="border-b border-neutral-300 pb-1 text-[17px] font-bold">{t("Funciones del decoder")}</h2>
            <ul className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 text-[15px] sm:grid-cols-3">
              {d.functions.map((f) => (
                <li key={f.key}>
                  <span className="font-mono font-bold">{f.key}</span> {f.label}
                </li>
              ))}
            </ul>
          </section>
        )}

        {item.item_events.length > 0 && (
          <section className="mt-5 break-inside-avoid">
            <h2 className="border-b border-neutral-300 pb-1 text-[17px] font-bold">{t("Últimos mantenimientos")}</h2>
            <ul className="mt-2 flex flex-col gap-1 text-[15px]">
              {item.item_events.slice(0, 5).map((e, i) => (
                <li key={i}>
                  <span className="font-mono text-neutral-600">{shortDate(e.happened_on, locale)}</span> · {e.title}
                </li>
              ))}
            </ul>
          </section>
        )}

        {item.notes && (
          <section className="mt-5 break-inside-avoid">
            <h2 className="border-b border-neutral-300 pb-1 text-[17px] font-bold">{t("Notas")}</h2>
            <p className="mt-2 whitespace-pre-line text-[15px]">{item.notes}</p>
          </section>
        )}
      </article>
    </div>
  );
}
