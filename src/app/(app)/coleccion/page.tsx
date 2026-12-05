import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import { coversOf } from "@/lib/photos";
import { KINDS, TRACTIONS, labelOf } from "@/lib/catalog";
import { money } from "@/lib/format";
import type { Item } from "@/lib/types";
import { Card, EmptyState, PhotoBox, ScaleBadge, Tag } from "@/components/ui";
import { ListItemMotion } from "@/components/motion";
import { FilterBar } from "./filter-bar";
import { getT } from "@/lib/i18n/server";
import { pricesShown } from "@/lib/prices";
import type { T } from "@/lib/i18n/translate";
import type { Locale } from "@/lib/i18n/config";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Mi colección") };
}

const ORDER: Record<string, { column: string; ascending: boolean }> = {
  recientes: { column: "created_at", ascending: false },
  nombre: { column: "name", ascending: true },
  valor: { column: "estimated_value", ascending: false },
  referencia: { column: "catalog_ref", ascending: true },
  compra: { column: "purchase_date", ascending: false },
};

const worth = (i: Item) => Number(i.estimated_value ?? i.purchase_price ?? 0);

export default async function ColeccionPage({ searchParams }: PageProps<"/coleccion">) {
  const sp = await searchParams;
  const get = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const { supabase } = await requireUser();
  const t = await getT();
  const { locale } = t;
  const showPrices = await pricesShown();

  let query = supabase
    .from("items")
    .select(
      "id, kind, traction, system, name, manufacturer, catalog_ref, scale, epoch, railway, road_number, dcc_address, status, purchase_price, estimated_value, location, details, item_photos(path, position)",
    );

  // Strip characters that mean something inside a PostgREST filter.
  const q = get("q")
    .replace(/[%,()"\\*]/g, " ")
    .trim();
  if (q) {
    const like = `"%${q}%"`;
    query = query.or(
      `name.ilike.${like},catalog_ref.ilike.${like},road_number.ilike.${like},manufacturer.ilike.${like},railway.ilike.${like}`,
    );
  }
  if (get("escala")) query = query.eq("scale", get("escala"));
  if (get("tipo")) query = query.eq("kind", get("tipo"));
  if (get("sistema")) query = query.eq("system", get("sistema"));
  if (get("compania")) query = query.eq("railway", get("compania"));
  if (get("epoca")) query = query.eq("epoch", get("epoca"));
  if (get("fabricante")) query = query.eq("manufacturer", get("fabricante"));
  if (get("situacion")) query = query.eq("status", get("situacion"));
  // Sorting by value would give the prices away, so it only works while they are shown.
  const order = (showPrices || get("orden") !== "valor" ? ORDER[get("orden")] : null) ?? ORDER.recientes;
  query = query.order(order.column, { ascending: order.ascending, nullsFirst: false });

  const [{ data, error }, { data: facets }] = await Promise.all([
    query,
    supabase.from("items").select("manufacturer, railway"),
  ]);
  const items = (data ?? []) as Item[];
  // The value shown falls back to the purchase price, so sort by that same number.
  if (showPrices && get("orden") === "valor") items.sort((a, b) => worth(b) - worth(a));
  const manufacturers = [...new Set((facets ?? []).map((f) => f.manufacturer).filter(Boolean))].sort();
  const railways = [...new Set((facets ?? []).map((f) => f.railway).filter(Boolean) as string[])].sort();
  const total = facets?.length ?? 0;
  const covers = coversOf(items);
  // Sold pieces aren't worth anything to you any more, unless you're looking at just those.
  const value = items
    .filter((i) => i.status !== "vendida" || get("situacion") === "vendida")
    .reduce((s, i) => s + worth(i), 0);
  const view = get("vista") || "cuadricula";

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="font-display text-[34px] font-bold tracking-tight">{t("Mi colección")}</h1>
        <span className="font-mono text-[16px] text-fg3">
          {t(items.length === 1 ? "{n} artículo" : "{n} artículos", { n: items.length })}
          {showPrices && ` · ${money(value, locale)}`}
        </span>
      </div>

      {total > 0 && <FilterBar manufacturers={manufacturers} railways={railways} showPrices={showPrices} />}

      {error && (
        <p role="alert" className="rounded-[10px] border border-red/40 bg-red2 px-3 py-2.5 text-red">
          {t("No se ha podido cargar la colección. Recarga la página.")}
        </p>
      )}

      {total === 0 ? (
        <EmptyState
          title={t("Aún no tienes artículos")}
          text={t("Empieza por tu locomotora favorita. Luego podrás filtrar por escala, compañía, época o sistema.")}
          action={{ href: "/anadir", label: t("Añadir artículo") }}
        />
      ) : items.length === 0 ? (
        <Card className="px-6 py-12 text-center text-fg2">{t("Ningún artículo coincide con estos filtros.")}</Card>
      ) : view === "tabla" ? (
        <TableView items={items} t={t} locale={locale} showPrices={showPrices} />
      ) : view === "lista" ? (
        <ListView items={items} covers={covers} t={t} locale={locale} showPrices={showPrices} />
      ) : (
        <GridView items={items} covers={covers} t={t} locale={locale} showPrices={showPrices} />
      )}
    </div>
  );
}

// Sits on top of the photo, so it gets a solid dark plate: a tinted badge disappears
// against a busy photo.
function StatusBadge({ status, t }: { status: Item["status"]; t: T }) {
  const label = status === "preventa" ? t("Reservado") : status === "prestada" ? t("Prestado") : t("Vendido");
  const dot = status === "vendida" ? "bg-[#e5604f]" : status === "prestada" ? "bg-[#7fb3ff]" : "bg-[#f59245]";
  return (
    <span className="absolute right-3 top-3 inline-flex h-8 items-center gap-2 rounded-lg bg-[#12110f]/85 px-2.5 text-[16px] font-semibold text-[#f6f1e7] shadow-[0_2px_8px_rgba(0,0,0,0.35)] backdrop-blur-sm">
      <i className={`h-2.5 w-2.5 rounded-full ${dot}`} aria-hidden />
      {label}
    </span>
  );
}

function subtitle(i: Item, t: T) {
  const traction = i.traction ? t(labelOf(TRACTIONS, i.traction)).toLowerCase() : "";
  return [t(labelOf(KINDS, i.kind)), traction].filter(Boolean).join(" ");
}

function GridView({
  items,
  covers,
  t,
  locale,
  showPrices,
}: {
  items: Item[];
  covers: Record<string, string>;
  t: T;
  locale: Locale;
  showPrices: boolean;
}) {
  return (
    <div className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
      {items.map((i, n) => (
        <ListItemMotion key={i.id} type="filter">
          <Link
            href={`/coleccion/${i.id}`}
            className="lazy-card press lift card-surface zoom-on-hover group block overflow-hidden rounded-2xl border border-ln bg-s1"
          >
            <div className="relative aspect-[4/3] overflow-hidden border-b border-ln">
              {/* The first row is on screen straight away: fetch those photos first. */}
              <PhotoBox src={covers[i.id]} alt={i.name} kind={i.kind} priority={n < 4} />
              {!covers[i.id] && <span className="absolute bottom-3 left-3 text-[16px] text-fg3">{t("Sin foto")}</span>}
              {i.status !== "coleccion" && <StatusBadge status={i.status} t={t} />}
            </div>
            <div className="p-4">
              <div className="flex items-center gap-1.5">
                <ScaleBadge scale={i.scale} />
                {i.epoch && (
                  <Tag>
                    {t("Ép.")} {i.epoch}
                  </Tag>
                )}
                {i.system === "digital" && <Tag>{t(i.details?.protocol ?? "Digital")}</Tag>}
                {showPrices && (
                  <span className="ml-auto font-semibold">{money(i.estimated_value ?? i.purchase_price, locale)}</span>
                )}
              </div>
              <p className="mt-2.5 truncate text-[18px] font-semibold group-hover:text-ambtx">{i.name}</p>
              <p className="truncate font-mono text-[16px] text-fg3">
                {[i.manufacturer, i.catalog_ref].filter(Boolean).join(" ")}
              </p>
            </div>
          </Link>
        </ListItemMotion>
      ))}
    </div>
  );
}

function ListView({
  items,
  covers,
  t,
  locale,
  showPrices,
}: {
  items: Item[];
  covers: Record<string, string>;
  t: T;
  locale: Locale;
  showPrices: boolean;
}) {
  return (
    <Card className="divide-y divide-ln overflow-hidden">
      {items.map((i) => (
        <Link
          key={i.id}
          href={`/coleccion/${i.id}`}
          className="lazy-row flex items-center gap-4 p-3 transition-colors duration-200 hover:bg-s2/60"
        >
          <div className="h-16 w-24 flex-none overflow-hidden rounded-lg border border-ln">
            <PhotoBox src={covers[i.id]} alt={i.name} kind={i.kind} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{i.name}</p>
            <p className="truncate text-[16px] text-fg3">
              <span className="font-mono">{[i.manufacturer, i.catalog_ref].filter(Boolean).join(" ")}</span> ·{" "}
              {subtitle(i, t)}
              {i.railway ? ` · ${i.railway}` : ""}
            </p>
          </div>
          <div className="hidden items-center gap-1.5 sm:flex">
            <ScaleBadge scale={i.scale} />
            {i.epoch && <Tag>{i.epoch}</Tag>}
          </div>
          {showPrices && (
            <span className="w-20 text-right font-semibold">
              {money(i.estimated_value ?? i.purchase_price, locale)}
            </span>
          )}
        </Link>
      ))}
    </Card>
  );
}

function TableView({ items, t, locale, showPrices }: { items: Item[]; t: T; locale: Locale; showPrices: boolean }) {
  const th = "whitespace-nowrap px-3 py-3 text-left text-[16px] font-semibold text-fg2";
  const td = "whitespace-nowrap px-3 py-3";
  return (
    <Card className="overflow-x-auto">
      <table className="w-full text-[17px]">
        <thead className="border-b border-ln">
          <tr>
            <th className={th}>{t("Esc.")}</th>
            <th className={th}>{t("Referencia")}</th>
            <th className={th}>{t("Modelo")}</th>
            <th className={th}>{t("Tipo")}</th>
            <th className={th}>{t("Compañía")}</th>
            <th className={th}>{t("Época")}</th>
            <th className={th}>{t("Matrícula")}</th>
            <th className={th}>{t("Sistema")}</th>
            <th className={th}>{t("Dirección")}</th>
            <th className={th}>{t("Ubicación")}</th>
            {showPrices && <th className={`${th} text-right`}>{t("Valor")}</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-ln">
          {items.map((i) => (
            <tr key={i.id} className="hover:bg-s2/50">
              <td className={td}>
                <ScaleBadge scale={i.scale} />
              </td>
              <td className={`${td} font-mono`}>{[i.manufacturer, i.catalog_ref].filter(Boolean).join(" ")}</td>
              <td className={td}>
                <Link href={`/coleccion/${i.id}`} className="font-semibold hover:text-ambtx">
                  {i.name}
                </Link>
              </td>
              <td className={`${td} text-fg2`}>{subtitle(i, t)}</td>
              <td className={td}>{i.railway ?? "—"}</td>
              <td className={td}>{i.epoch ?? "—"}</td>
              <td className={`${td} font-mono`}>{i.road_number ?? "—"}</td>
              <td className={`${td} text-fg2`}>
                {i.system === "digital"
                  ? t(i.details?.protocol ?? "Digital")
                  : i.system === "analogico"
                    ? `${t("Analóg.")} ${i.details?.current === "ac" ? "AC" : "DC"}`
                    : "—"}
              </td>
              <td className={`${td} font-mono`}>{i.dcc_address ?? "—"}</td>
              <td className={`${td} text-fg2`}>{i.location ?? "—"}</td>
              {showPrices && (
                <td className={`${td} text-right font-semibold`}>
                  {money(i.estimated_value ?? i.purchase_price, locale)}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
