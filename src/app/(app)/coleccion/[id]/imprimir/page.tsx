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

export const metadata: Metadata = { title: "Ficha para imprimir" };

// One piece on one sheet, to keep in its box or hand over with it.
export default async function ImprimirFichaPage({ params }: PageProps<"/coleccion/[id]/imprimir">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { supabase } = await requireUser();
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
  const yesNo = (v?: boolean) => (v === undefined ? undefined : v ? "Sí" : "No");
  const kind = [labelOf(KINDS, item.kind), item.traction ? labelOf(TRACTIONS, item.traction).toLowerCase() : ""]
    .filter(Boolean)
    .join(" ");

  const sections: { title: string; rows: [string, string | undefined | null][] }[] = [
    {
      title: "Identificación",
      rows: [
        ["Fabricante", item.manufacturer],
        ["Referencia", item.catalog_ref],
        ["Escala", scale ? `${scale.label} · ${scale.ratio} · ${scale.gauge}` : item.scale],
        ["Tipo", kind],
        ["Año del modelo", d.modelYear?.toString()],
        ["EAN", d.ean],
        ["Edición limitada", d.limitedEdition],
        ["Longitud", d.lengthMm ? `${d.lengthMm} mm` : undefined],
        ["Enganche", d.coupler],
      ],
    },
    {
      title: "El tren real",
      rows: [
        ["Compañía", item.railway],
        ["Matrícula", item.road_number],
        ["Época", item.epoch],
        ["Librea", d.livery],
        ["Rodaje", d.wheelArrangement],
      ],
    },
    {
      title: "Sistema",
      rows:
        item.system === "digital"
          ? [
              ["Sistema", `Digital${d.protocol ? ` · ${d.protocol}` : ""}`],
              ["Dirección", item.dcc_address?.toString()],
              ["Decoder", d.decoder],
              ["Sonido", yesNo(d.sound)],
              ["RailCom", yesNo(d.railcom)],
            ]
          : item.system === "analogico"
            ? [
                ["Sistema", `Analógico · ${d.current === "ac" ? "alterna" : "continua"}`],
                ["Preparada para digital", d.digitalReady ? `Sí${d.interface ? ` · ${d.interface}` : ""}` : "No"],
              ]
            : [["Sistema", undefined]],
    },
    {
      title: "Compra y estado",
      rows: [
        ["Fecha de compra", item.purchase_date ? shortDate(item.purchase_date) : undefined],
        ["Precio", item.purchase_price !== null ? money(item.purchase_price, item.currency) : undefined],
        ["Valor estimado", item.estimated_value !== null ? money(item.estimated_value, item.currency) : undefined],
        ["Origen", d.origin ? labelOf(ORIGINS, d.origin) : undefined],
        ["Tienda / vendedor", d.seller],
        ["Estado", item.condition ? labelOf(CONDITIONS, item.condition) : undefined],
        ["Caja original", yesNo(d.hasBox)],
        ["Instrucciones", yesNo(d.hasInstructions)],
        ["Ubicación", item.location],
      ],
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <Link href={`/coleccion/${item.id}`} className={btn.ghost}>
          <ChevronLeft className="h-5 w-5" /> Volver a la ficha
        </Link>
        <p className="mr-auto text-fg3">Cabe en una hoja. Para un PDF, elige «Guardar como PDF» al imprimir.</p>
        <PrintButton label="Imprimir o guardar PDF" />
      </div>

      <article className="mx-auto w-full max-w-[820px] rounded-xl border border-ln bg-white p-6 text-black sm:p-8 print:max-w-none print:rounded-none print:border-0 print:p-0">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-black pb-4">
          <div className="min-w-0 flex-1">
            <p className="text-[15px] text-neutral-500">Railodex · Ficha de la pieza</p>
            <h1 className="font-display text-[30px] font-bold leading-tight">{item.name}</h1>
            <p className="text-[17px] text-neutral-700">
              {[item.manufacturer, item.catalog_ref].filter(Boolean).join(" ")}
              {item.railway ? ` · ${item.railway}` : ""}
            </p>
          </div>
          <p className="font-mono text-[14px] text-neutral-500">Impresa el {shortDate(todayISO(TIME_ZONE))}</p>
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
                {s.rows.every(([, v]) => !v) && <p className="text-neutral-500">Sin datos.</p>}
              </dl>
            </section>
          ))}
        </div>

        {item.system === "digital" && d.functions && d.functions.length > 0 && (
          <section className="mt-5 break-inside-avoid">
            <h2 className="border-b border-neutral-300 pb-1 text-[17px] font-bold">Funciones del decoder</h2>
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
            <h2 className="border-b border-neutral-300 pb-1 text-[17px] font-bold">Últimos mantenimientos</h2>
            <ul className="mt-2 flex flex-col gap-1 text-[15px]">
              {item.item_events.slice(0, 5).map((e) => (
                <li key={`${e.happened_on}-${e.title}`}>
                  <span className="font-mono text-neutral-600">{shortDate(e.happened_on)}</span> · {e.title}
                </li>
              ))}
            </ul>
          </section>
        )}

        {item.notes && (
          <section className="mt-5 break-inside-avoid">
            <h2 className="border-b border-neutral-300 pb-1 text-[17px] font-bold">Notas</h2>
            <p className="mt-2 whitespace-pre-line text-[15px]">{item.notes}</p>
          </section>
        )}
      </article>
    </div>
  );
}
