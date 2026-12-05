import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, CircleCheck, TriangleAlert } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { isUuid } from "@/lib/ids";
import { coversOf } from "@/lib/photos";
import { EPOCHS } from "@/lib/catalog";
import { money } from "@/lib/format";
import type { Item } from "@/lib/types";
import { Card, btn } from "@/components/ui";
import { CompositionHeader, Train, type Member } from "./train";
import { getT } from "@/lib/i18n/server";
import { pricesShown } from "@/lib/prices";

// Shared by the page title and the page, so the composition is only asked for once.
const loadComposition = cache(async (id: string) => {
  const { supabase } = await requireUser();
  const { data } = await supabase.from("compositions").select("id, name").eq("id", id).maybeSingle();
  return data;
});

export async function generateMetadata({ params }: PageProps<"/composiciones/[id]">): Promise<Metadata> {
  const { id } = await params;
  const comp = isUuid(id) ? await loadComposition(id) : null;
  return { title: comp?.name ?? (await getT())("Composición") };
}

export default async function ComposicionPage({ params }: PageProps<"/composiciones/[id]">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { supabase } = await requireUser();
  const t = await getT();
  const { locale } = t;
  const showPrices = await pricesShown();

  const [comp, { data: links }, { data: all }] = await Promise.all([
    loadComposition(id),
    supabase.from("composition_items").select("item_id, position").eq("composition_id", id).order("position"),
    supabase
      .from("items")
      .select(
        "id, kind, traction, system, name, manufacturer, catalog_ref, scale, epoch, purchase_price, estimated_value, status, details, item_photos(path, position)",
      )
      .order("name"),
  ]);
  if (!comp) notFound();

  const items = (all ?? []) as Item[];
  const byId = new Map(items.map((i) => [i.id, i]));
  const ordered = (links ?? []).map((l) => byId.get(l.item_id)).filter(Boolean) as Item[];
  const inTrain = new Set(ordered.map((i) => i.id));
  const covers = coversOf(items);

  const members: Member[] = ordered.map((i) => ({
    id: i.id,
    name: i.name,
    kind: i.kind,
    scale: i.scale,
    ref: [i.manufacturer, i.catalog_ref].filter(Boolean).join(" "),
    cover: covers[i.id],
    sold: i.status === "vendida",
  }));
  // Sold pieces stay in trains they were already in, but you can't add new ones.
  const available = items
    .filter((i) => !inTrain.has(i.id) && i.status !== "vendida")
    .map((i) => ({
      id: i.id,
      name: i.name,
      kind: i.kind,
      scale: i.scale,
      ref: [i.manufacturer, i.catalog_ref].filter(Boolean).join(" "),
      cover: covers[i.id],
    }));

  const withLength = ordered.filter((i) => i.details?.lengthMm);
  const length = withLength.reduce((s, i) => s + Number(i.details.lengthMm), 0);
  const value = ordered.reduce((s, i) => s + Number(i.estimated_value ?? i.purchase_price ?? 0), 0);
  const epochs = [...new Set(ordered.map((i) => i.epoch).filter(Boolean) as string[])];

  // Things worth knowing before you put this train on the layout.
  const warnings: string[] = [];
  const scales = new Set(ordered.map((i) => i.scale));
  if (scales.size > 1) warnings.push(t("Mezcla escalas: {list}.", { list: [...scales].join(", ") }));
  if (epochs.length > 1) {
    const idx = epochs.map((e) => EPOCHS.indexOf(e as (typeof EPOCHS)[number]));
    if (Math.max(...idx) - Math.min(...idx) > 1)
      warnings.push(t("Mezcla épocas muy separadas: {list}.", { list: epochs.sort().join(", ") }));
  }
  const tractors = ordered.filter((i) => i.kind === "locomotora" || i.kind === "automotor");
  if (tractors.some((i) => i.system === "digital") && tractors.some((i) => i.system === "analogico")) {
    warnings.push(t("Hay locomotoras digitales y analógicas en el mismo tren."));
  }
  const currents = new Set(
    tractors.filter((i) => i.system === "analogico" && i.details?.current).map((i) => i.details.current),
  );
  if (currents.size > 1) warnings.push(t("Hay locomotoras de corriente continua y alterna."));
  const couplers = new Set(ordered.map((i) => i.details?.coupler).filter(Boolean));
  if (couplers.size > 1)
    warnings.push(t("Enganches distintos: {list}.", { list: [...couplers].map((c) => t(c!)).join(", ") }));
  if (ordered.length > 0 && tractors.length === 0) warnings.push(t("El tren no tiene locomotora ni automotor."));

  return (
    <div className="flex flex-col gap-5">
      <Link href="/composiciones" className={`${btn.ghost} self-start`}>
        <ChevronLeft className="h-4 w-4" /> {t("Composiciones")}
      </Link>
      <CompositionHeader id={comp.id} name={comp.name} />

      <div className={`grid grid-cols-2 gap-3 ${showPrices ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
        <Stat label={t("Artículos")} value={String(ordered.length)} />
        <Stat
          label={t("Longitud del tren")}
          value={length ? `${(length / 10).toLocaleString(t.intl, { maximumFractionDigits: 1 })} cm` : "—"}
          sub={
            withLength.length < ordered.length
              ? t("Faltan medidas de {n}", { n: ordered.length - withLength.length })
              : undefined
          }
        />
        {showPrices && <Stat label={t("Valor")} value={money(value, locale)} />}
        <Stat label={t("Épocas")} value={epochs.length ? epochs.join(" · ") : "—"} />
      </div>

      <Train id={comp.id} members={members} available={available} />

      {ordered.length > 0 && (
        <Card className="p-4">
          {warnings.length === 0 ? (
            <p className="flex items-center gap-2 text-grn">
              <CircleCheck className="h-5 w-5" />{" "}
              {t("Sin avisos: misma escala, épocas compatibles y nada que choque entre los artículos.")}
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {warnings.map((w) => (
                <li key={w} className="flex items-start gap-2 text-ambtx">
                  <TriangleAlert className="mt-0.5 h-5 w-5 flex-none" /> {w}
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <Card className="p-4">
      <p className="text-[17px] text-fg2">{label}</p>
      <p className="mt-1 font-display text-[24px] font-bold">{value}</p>
      {sub && <p className="text-[15px] text-fg3">{sub}</p>}
    </Card>
  );
}
