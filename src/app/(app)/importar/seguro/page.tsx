import type { Metadata } from "next";
import { fetchAll } from "@/lib/fetch-all";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { coversOf } from "@/lib/photos";
import { CONDITIONS, labelOf } from "@/lib/catalog";
import { money, shortDate } from "@/lib/format";
import { TIME_ZONE, todayISO } from "@/lib/dates";
import type { Item } from "@/lib/types";
import { PhotoBox, btn } from "@/components/ui";
import { PrintButton } from "@/components/print-button";
import { getT } from "@/lib/i18n/server";
import { pricesShown } from "@/lib/prices";
import { PricesHidden } from "@/components/prices-hidden";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Informe para el seguro") };
}

// Printable inventory. The browser's "Save as PDF" turns it into the PDF for the insurer.
export default async function SeguroPage() {
  const { supabase, email, name } = await requireUser();
  const t = await getT();
  const { locale } = t;
  if (!(await pricesShown())) return <PricesHidden title={t("Informe para el seguro")} />;
  const { data } = await fetchAll((from, to) =>
    supabase
      .from("items")
      .select("*, item_photos(path, position)")
      .neq("status", "vendida")
      .order("id")
      .range(from, to),
  );
  // Sorted here because the value falls back to the purchase price when there's no estimate.
  const value = (i: Item) => Number(i.estimated_value ?? i.purchase_price ?? 0);
  const items = ((data ?? []) as Item[]).sort((a, b) => value(b) - value(a));
  const covers = coversOf(items);

  const total = items.reduce((s, i) => s + value(i), 0);
  const today = todayISO(TIME_ZONE);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <Link href="/importar" className={btn.ghost}>
          <ChevronLeft className="h-4 w-4" /> {t("Importar y exportar")}
        </Link>
        <p className="mr-auto text-fg3">{t("Para guardarlo en PDF, pulsa Imprimir y elige «Guardar como PDF».")}</p>
        <PrintButton label="Imprimir o guardar PDF" />
      </div>

      <article className="rounded-xl border border-ln bg-white p-6 text-black sm:p-8 print:rounded-none print:border-0 print:p-0">
        <header className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-black pb-4">
          <div>
            <p className="font-mono text-[14px] uppercase tracking-[0.08em] text-neutral-500">
              {t("Railodex · Inventario de colección")}
            </p>
            <h1 className="font-display text-[28px] font-bold">{t("Informe para el seguro")}</h1>
            <p className="text-[16px] text-neutral-600">
              {t("Titular: {name} · Fecha: {date}", { name: name || email, date: shortDate(today, locale) })}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[16px] text-neutral-600">{t("{n} artículos", { n: items.length })}</p>
            <p className="font-display text-[26px] font-bold">{money(total, locale)}</p>
            <p className="text-[14px] text-neutral-500">{t("Valor estimado total")}</p>
          </div>
        </header>

        <div className="mt-4 overflow-x-auto print:overflow-visible">
          <table className="w-full min-w-[560px] text-[15px] print:min-w-0">
            <thead>
              <tr className="border-b border-neutral-300 text-left text-[13px] uppercase tracking-[0.05em] text-neutral-500">
                <th className="py-2 pr-2">{t("Foto")}</th>
                <th className="py-2 pr-2">{t("Artículo")}</th>
                <th className="py-2 pr-2">{t("Referencia")}</th>
                <th className="py-2 pr-2">{t("Estado")}</th>
                <th className="py-2 pr-2">{t("Compra")}</th>
                <th className="py-2 text-right">{t("Valor")}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id} className="break-inside-avoid border-b border-neutral-200 align-top">
                  <td className="py-2 pr-2">
                    <div className="h-12 w-16 overflow-hidden rounded border border-neutral-300">
                      <PhotoBox src={covers[i.id]} alt={i.name} kind={i.kind} />
                    </div>
                  </td>
                  <td className="py-2 pr-2">
                    <p className="font-semibold">{i.name}</p>
                    <p className="text-neutral-600">
                      {[i.scale, i.railway, i.road_number].filter(Boolean).join(" · ")}
                    </p>
                  </td>
                  <td className="py-2 pr-2 font-mono">
                    {[i.manufacturer, i.catalog_ref].filter(Boolean).join(" ")}
                    {i.details?.ean && (
                      <span className="block text-neutral-500">
                        {t("EAN")} {i.details.ean}
                      </span>
                    )}
                  </td>
                  <td className="py-2 pr-2">
                    {t(labelOf(CONDITIONS, i.condition)) || "—"}
                    {i.details?.hasBox && <span className="block text-neutral-500">{t("Con caja")}</span>}
                  </td>
                  <td className="py-2 pr-2">
                    {money(i.purchase_price, locale)}
                    {i.purchase_date && (
                      <span className="block text-neutral-500">{shortDate(i.purchase_date, locale)}</span>
                    )}
                  </td>
                  <td className="py-2 text-right font-semibold">{money(value(i), locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-[13px] text-neutral-500">
          {t("Valores estimados por el propietario. Donde no hay valor estimado se usa el precio de compra.")}
        </p>
      </article>
    </div>
  );
}
