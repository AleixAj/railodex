// Live preview of the ficha, shown next to the wizard on wide screens.

import { KINDS, TRACTIONS, labelOf, type Kind } from "@/lib/catalog";
import { PhotoBox, ScaleBadge, Tag } from "@/components/ui";
import type { ItemPayload } from "@/app/(app)/anadir/actions";
import { useT } from "@/lib/i18n/client";
import { usePricesShown } from "@/components/prices-context";

export function Preview({ form, cover }: { form: ItemPayload; cover?: string }) {
  const t = useT();
  const showPrices = usePricesShown();
  const d = form.details;
  const rows: [string, string | undefined][] = [
    [
      t("Tipo"),
      [
        t(labelOf(KINDS, form.kind)),
        form.traction
          ? t(labelOf(TRACTIONS, form.traction)).toLowerCase()
          : d.wagonSubtype && t(d.wagonSubtype).toLowerCase(),
      ]
        .filter(Boolean)
        .join(" ") || undefined,
    ],
    [t("Rodaje"), d.wheelArrangement],
    [
      t("Sistema"),
      form.system === "digital"
        ? [t(d.protocol ?? "Digital"), d.sound ? t("con sonido") : ""].filter(Boolean).join(" · ")
        : form.system === "analogico"
          ? `${t("Analógico")} ${d.current === "ac" ? "AC" : d.current === "dc" ? "DC" : ""}`.trim()
          : undefined,
    ],
    [t("Decoder"), form.system === "digital" ? d.decoder : undefined],
    [t("Dirección"), form.system === "digital" ? form.dcc_address : undefined],
    [t("Compañía"), form.railway],
    [t("Compra"), showPrices && form.purchase_price ? `${form.purchase_price} €` : undefined],
    [t("Ubicación"), form.location],
  ];
  const title = form.name || [form.railway, form.road_number].filter(Boolean).join(" ") || t("Nuevo artículo");
  return (
    <aside className="hidden lg:block">
      <div className="sticky top-[96px]">
        <p className="mb-2 text-[16px] font-semibold text-fg2">{t("Vista previa de la ficha")}</p>
        <div className="overflow-hidden rounded-xl border border-ln bg-s1">
          <div className="aspect-[4/3] border-b border-ln">
            <PhotoBox src={cover} alt={t("Portada")} kind={(form.kind || "locomotora") as Kind} />
          </div>
          <div className="p-4">
            <div className="flex gap-1.5">
              {form.scale && <ScaleBadge scale={form.scale} />}
              {form.epoch && (
                <Tag>
                  {t("Ép.")} {form.epoch}
                </Tag>
              )}
            </div>
            <p className="mt-2 text-[19px] font-semibold leading-tight">{title}</p>
            <p className="font-mono text-[16px] text-fg3">
              {[form.manufacturer, form.catalog_ref].filter(Boolean).join(" · ") || t("Fabricante · referencia")}
            </p>
            <dl className="mt-3 flex flex-col gap-1.5 text-[16px]">
              {rows
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3">
                    <dt className="text-fg3">{k}</dt>
                    <dd className="text-right font-mono">{v}</dd>
                  </div>
                ))}
            </dl>
          </div>
        </div>
      </div>
    </aside>
  );
}
