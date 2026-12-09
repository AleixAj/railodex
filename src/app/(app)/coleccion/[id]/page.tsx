import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Copy, MapPin, Pencil, Printer, TriangleAlert, Warehouse } from "lucide-react";
import { rowSlot, slotKey } from "@/lib/warehouse";
import { requireUser } from "@/lib/supabase/server";
import { photoSrc } from "@/lib/photos";
import { isUuid } from "@/lib/ids";
import {
  CONDITIONS,
  EVENT_KINDS,
  KINDS,
  ORIGINS,
  TRACTIONS,
  WHEEL_ARRANGEMENTS,
  labelOf,
  scaleInfo,
} from "@/lib/catalog";
import { completeness, money, shortDate } from "@/lib/format";
import type { Item, ItemDocument, ItemEvent, ItemLoan, ItemPhoto, ItemRun } from "@/lib/types";
import { Card, ScaleBadge, SectionTitle, Tag, btn } from "@/components/ui";
import { WheelDiagram } from "@/components/wheel-diagram";
import {
  AddEventForm,
  CompositionPicker,
  DeleteEventButton,
  DeleteItemButton,
  Gallery,
  StatusSelect,
} from "./client-parts";
import { DocumentsCard, LoanCard } from "./extras";
import { BoxCard, type BoxPiece } from "./box-card";
import { CvCard, RunsCard } from "./tech-cards";
import { lastServices, usage } from "@/lib/runs";

/** Sessions listed on the card; the totals still count all of them. */
const RUNS_SHOWN = 50;
import { fetchAll } from "@/lib/fetch-all";
import { getT } from "@/lib/i18n/server";
import { pricesShown } from "@/lib/prices";

type FichaItem = Item & {
  item_photos: ItemPhoto[];
  item_events: ItemEvent[];
  composition_items: { composition_id: string }[];
  item_loans: ItemLoan[];
  item_documents: ItemDocument[];
};

// One request-scoped loader, so the page title and the page share the same query.
const loadItem = cache(async (id: string) => {
  const { supabase } = await requireUser();
  const { data } = await supabase
    .from("items")
    .select(
      "*, item_photos(id, item_id, path, position), item_events(*), composition_items(composition_id), item_loans(*), item_documents(*)",
    )
    .eq("id", id)
    .order("position", { referencedTable: "item_photos" })
    .order("happened_on", { referencedTable: "item_events", ascending: false })
    .order("lent_on", { referencedTable: "item_loans", ascending: false })
    .order("created_at", { referencedTable: "item_documents" })
    .maybeSingle();
  return data as FichaItem | null;
});

export async function generateMetadata({ params }: PageProps<"/coleccion/[id]">): Promise<Metadata> {
  const { id } = await params;
  const item = isUuid(id) ? await loadItem(id) : null;
  return { title: item?.name ?? (await getT())("Artículo") };
}

export default async function FichaPage({ params, searchParams }: PageProps<"/coleccion/[id]">) {
  const { id } = await params;
  const failedPhotos = Number((await searchParams).fotos_fallidas) || 0;
  if (!isUuid(id)) notFound();
  const { supabase, userId } = await requireUser();
  const t = await getT();
  const { locale } = t;
  const showPrices = await pricesShown();

  // The piece, the trains list and the DCC addresses in use, all at once.
  const [item, { data: compsData }, { data: addressData }, runsRes] = await Promise.all([
    loadItem(id),
    supabase.from("compositions").select("id, name").order("name"),
    supabase.from("items").select("id, name, dcc_address").not("dcc_address", "is", null).neq("status", "vendida"),
    // Up to 2000 sessions per piece: page past Supabase's 1000 rows so the totals add up.
    fetchAll<ItemRun>((from, to) =>
      supabase
        .from("item_runs")
        .select("id, item_id, ran_on, minutes, notes")
        .eq("item_id", id)
        .order("ran_on", { ascending: false })
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, to),
    ),
  ]);
  if (!item) notFound();

  // Boxes (sets). Skipped while the papelera_cajas_horas migration hasn't run (no box_id yet).
  const hasBoxes = "box_id" in item;
  const pieceRef = (p: { manufacturer: string; catalog_ref: string | null }) =>
    [p.manufacturer, p.catalog_ref].filter(Boolean).join(" ");
  let box: { id: string; name: string } | null = null;
  let boxMembers: BoxPiece[] = [];
  let otherBoxes: { id: string; name: string; count: number }[] = [];
  let boxCandidates: BoxPiece[] = [];
  if (hasBoxes) {
    const [{ data: boxesData }, { data: boxedData }, { data: looseData }] = await Promise.all([
      supabase.from("item_boxes").select("id, name").order("name"),
      supabase.from("items").select("id, name, manufacturer, catalog_ref, box_id").not("box_id", "is", null),
      item.box_id
        ? supabase
            .from("items")
            .select("id, name, manufacturer, catalog_ref")
            .is("box_id", null)
            .neq("id", item.id)
            .order("name")
        : Promise.resolve({ data: [] }),
    ]);
    const boxed = boxedData ?? [];
    const counts = new Map<string, number>();
    boxed.forEach((b) => counts.set(b.box_id, (counts.get(b.box_id) ?? 0) + 1));
    box = (boxesData ?? []).find((b) => b.id === item.box_id) ?? null;
    boxMembers = boxed
      .filter((b) => b.box_id === item.box_id && b.id !== item.id)
      .map((b) => ({ id: b.id, name: b.name, ref: pieceRef(b) }));
    otherBoxes = (boxesData ?? [])
      .filter((b) => b.id !== item.box_id)
      .map((b) => ({ ...b, count: counts.get(b.id) ?? 0 }));
    boxCandidates = (looseData ?? []).map((b) => ({ id: b.id, name: b.name, ref: pieceRef(b) }));
  }

  // Hours of use, for locos and railcars. Hidden too until the migration has run.
  const tractor = item.kind === "locomotora" || item.kind === "automotor";
  const runs = runsRes.data;
  const showRuns = tractor && !runsRes.error;
  const used = usage(runs, item.item_events).get(item.id) ?? { total: 0, sinceService: 0 };
  const lastService = lastServices(item.item_events).get(item.id) ?? null;

  const inTrains = new Set(item.composition_items.map((l) => l.composition_id));
  const compositions = (compsData ?? []).map((c) => ({ ...c, member: inTrains.has(c.id) }));

  const d = item.details ?? {};
  const shelf = rowSlot({
    shelf_rack: item.shelf_rack ?? null,
    shelf_bay: item.shelf_bay ?? null,
    shelf_level: item.shelf_level ?? null,
  });
  const photos = item.item_photos;
  const events = item.item_events;
  const gallery = photos.map((p) => ({ full: photoSrc(p.path), thumb: photoSrc(p.path, "thumb") }));

  const duplicate =
    item.dcc_address !== null && item.status !== "vendida"
      ? (addressData ?? []).find((a) => a.dcc_address === item.dcc_address && a.id !== item.id)
      : undefined;

  const pct = completeness(item, photos.length);
  const wa =
    item.traction && d.wheelArrangement
      ? WHEEL_ARRANGEMENTS[item.traction]?.find((w) => w.uic === d.wheelArrangement)
      : undefined;
  const altLabel = item.traction === "vapor" ? "Whyte" : "AAR";
  const kindLine = [
    t(labelOf(KINDS, item.kind)),
    item.traction
      ? t(labelOf(TRACTIONS, item.traction)).toLowerCase()
      : d.wagonSubtype && t(d.wagonSubtype).toLowerCase(),
  ]
    .filter(Boolean)
    .join(" ");
  const eventsTotal = events.reduce((s, e) => s + Number(e.cost ?? 0), 0);

  return (
    <div className="flex flex-col gap-6">
      {failedPhotos > 0 && (
        <p role="alert" className="flex items-start gap-2 rounded-lg border border-red/40 bg-red2 p-3 text-red">
          <TriangleAlert className="mt-0.5 h-5 w-5 flex-none" />
          {failedPhotos === 1
            ? t(
                "El artículo se ha guardado, pero una foto no se ha podido subir. Puedes volver a añadirla desde Editar.",
              )
            : t(
                "El artículo se ha guardado, pero {n} fotos no se han podido subir. Puedes volver a añadirlas desde Editar.",
                { n: failedPhotos },
              )}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Link href="/coleccion" className={btn.ghost}>
          <ChevronLeft className="h-5 w-5" /> {t("Volver a la colección")}
        </Link>
        <div className="grid w-full grid-cols-3 gap-2 sm:ml-auto sm:flex sm:w-auto sm:flex-wrap max-sm:[&>*]:h-auto max-sm:[&>*]:flex-col max-sm:[&>*]:gap-1 max-sm:[&>*]:px-1 max-sm:[&>*]:py-2.5 max-sm:[&>*]:text-[15px]">
          <Link href={`/coleccion/${item.id}/editar`} className={btn.secondary}>
            <Pencil className="h-5 w-5" /> {t("Editar")}
          </Link>
          <Link href={`/anadir?duplicar=${item.id}`} className={`${btn.secondary}`} title={t("Duplicar")}>
            <Copy className="h-5 w-5" /> <span>{t("Duplicar")}</span>
          </Link>
          <Link href={`/coleccion/${item.id}/imprimir`} className={btn.secondary}>
            <Printer className="h-5 w-5" /> {t("Imprimir")}
          </Link>
          <CompositionPicker itemId={item.id} compositions={compositions} />
          <DeleteItemButton itemId={item.id} name={item.name} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr]">
        <Gallery photos={gallery} name={item.name} kind={item.kind} />

        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <ScaleBadge scale={item.scale} />
            {item.epoch && <Tag>{t("Época {e}", { e: item.epoch })}</Tag>}
            <StatusSelect itemId={item.id} status={item.status} />
          </div>
          <div>
            <h1 className="font-display text-[36px] font-bold leading-[1.05] tracking-tight">{item.name}</h1>
            <p className="mt-1 text-[19px] text-fg2">
              {[kindLine, item.railway, item.manufacturer].filter(Boolean).join(" · ")}
            </p>
          </div>

          <Card className="grid grid-cols-1 divide-y divide-ln sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <Mono label={t("Referencia")} value={[item.manufacturer, item.catalog_ref].filter(Boolean).join(" ")} />
            <Mono label={t("Matrícula")} value={item.road_number ?? "—"} />
            <Mono
              label={t("Dirección")}
              value={item.dcc_address !== null ? String(item.dcc_address) : "—"}
              accent={item.dcc_address !== null}
            />
          </Card>

          <div className={`grid gap-3 ${showPrices ? "grid-cols-2" : "grid-cols-1"}`}>
            {showPrices && (
              <Card className="p-4">
                <p className="text-[17px] text-fg2">{t("Valor estimado")}</p>
                <p className="mt-1 font-display text-[28px] font-bold">
                  {money(item.estimated_value ?? item.purchase_price, locale, item.currency)}
                </p>
                <p className="text-[16px] text-fg3">
                  {t("Compra {amount}", { amount: money(item.purchase_price, locale, item.currency) })}
                </p>
              </Card>
            )}
            <Card className="p-4">
              <p className="text-[17px] text-fg2">{t("Ficha completa")}</p>
              <p className="mt-1 font-display text-[28px] font-bold">{pct} %</p>
              <div className="mt-2 h-1.5 rounded-full bg-s2">
                <div className="h-full rounded-full bg-amb" style={{ width: `${pct}%` }} />
              </div>
            </Card>
          </div>

          <Card className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
            <MapPin className="h-5 w-5 text-fg3" />
            <span className="flex-1">{item.location ?? t("Sin ubicación")}</span>
            {item.condition && <span className="text-fg2">{t(labelOf(CONDITIONS, item.condition))}</span>}
            {item.status !== "vendida" && (
              <Link
                href={shelf ? `/almacen?c=${slotKey(shelf)}` : `/almacen?colocar=${item.id}`}
                className="inline-flex min-h-11 items-center gap-1.5 font-medium text-ambtx hover:underline"
              >
                <Warehouse className="h-4 w-4" />
                {shelf ? t("Ver en el almacén") : t("Colocar en el almacén")}
              </Link>
            )}
          </Card>
        </div>
      </div>

      {(item.kind === "locomotora" || item.kind === "automotor" || item.system) && (
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-2xl font-bold">{t("Técnico")}</h2>
          <div className="grid gap-3 lg:grid-cols-3">
            {d.wheelArrangement && (
              <Card className="p-5">
                <div className="flex items-baseline justify-between">
                  <span className="text-[17px] text-fg2">{t("Rodaje")}</span>
                  {wa?.alt && (
                    <span className="font-mono text-[15px] text-fg3">
                      {altLabel} {wa.alt}
                    </span>
                  )}
                </div>
                <p className="mt-1 font-mono text-[30px] font-semibold">{d.wheelArrangement}</p>
                <WheelDiagram
                  uic={d.wheelArrangement}
                  traction={item.traction}
                  label={t("Rodaje {uic}", { uic: d.wheelArrangement })}
                />
                <p className="mt-2 flex gap-4 text-[15px] text-fg3">
                  <span className="flex items-center gap-1.5">
                    <i className="h-2.5 w-2.5 rounded-full bg-amb" />
                    {t("Eje motor")}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <i className="h-2.5 w-2.5 rounded-full border border-fg3" />
                    {t("Eje portante")}
                  </span>
                </p>
              </Card>
            )}
            <Card className="p-5">
              <p className="text-[17px] text-fg2">{t("Medidas y rodadura")}</p>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
                <Spec label={t("Longitud")} value={d.lengthMm ? `${d.lengthMm} mm` : undefined} />
                <Spec
                  label={t("Escala")}
                  value={
                    scaleInfo(item.scale)
                      ? `${scaleInfo(item.scale)!.ratio} · ${scaleInfo(item.scale)!.gauge}`
                      : item.scale
                  }
                />
                <Spec label={t("Enganche")} value={d.coupler && t(d.coupler)} />
                <Spec
                  label={t("Transmisión")}
                  value={
                    d.transmission
                      ? t({ electrica: "Eléctrica", hidraulica: "Hidráulica", mecanica: "Mecánica" }[d.transmission])
                      : undefined
                  }
                />
                {item.traction === "vapor" && (
                  <Spec label={t("Ténder")} value={d.tender === undefined ? undefined : d.tender ? t("Sí") : t("No")} />
                )}
                {item.traction === "vapor" && (
                  <Spec
                    label={t("Humo")}
                    value={d.smokeGenerator === undefined ? undefined : d.smokeGenerator ? t("Sí") : t("No")}
                  />
                )}
                {item.traction === "electrica" && <Spec label={t("Pantógrafos")} value={d.pantographs?.toString()} />}
              </dl>
            </Card>
            <Card className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-[17px] text-fg2">{t("Sistema")}</span>
                {item.system === "digital" && d.protocol && <Tag tone="amb">{t(d.protocol)}</Tag>}
              </div>
              {item.system === "digital" ? (
                <>
                  <p className="mt-1 text-[20px] font-semibold">{d.decoder ?? t("Decoder sin indicar")}</p>
                  <dl className="mt-3 flex flex-col gap-1.5 text-[17px]">
                    <Row
                      label={t("Origen")}
                      value={
                        d.decoderOrigin === "instalado"
                          ? t("Instalado después")
                          : d.decoderOrigin === "fabrica"
                            ? t("De fábrica")
                            : undefined
                      }
                    />
                    <Row
                      label={t("Sonido")}
                      value={d.sound ? (d.speaker ? `${t("Sí")} · ${d.speaker}` : t("Sí")) : t("No")}
                    />
                    <Row label={t("RailCom")} value={d.railcom ? t("Sí") : t("No")} />
                    <Row label={t("Firmware")} value={d.firmware} mono />
                  </dl>
                </>
              ) : item.system === "analogico" ? (
                <>
                  <p className="mt-1 text-[20px] font-semibold">
                    {t("Analógico")} · {d.current === "ac" ? t("alterna (3 carriles)") : t("continua (2 carriles)")}
                  </p>
                  <dl className="mt-3 flex flex-col gap-1.5 text-[17px]">
                    <Row
                      label={t("Preparada para digital")}
                      value={d.digitalReady ? `${t("Sí")}${d.interface ? ` · ${t(d.interface)}` : ""}` : t("No")}
                    />
                    <Row
                      label={t("Luces direccionales")}
                      value={d.directionalLights === undefined ? undefined : d.directionalLights ? t("Sí") : t("No")}
                    />
                  </dl>
                </>
              ) : (
                <p className="mt-2 text-fg3">{t("Sin indicar.")}</p>
              )}
              {duplicate && (
                <Link
                  href={`/coleccion/${duplicate.id}`}
                  className="mt-3 flex items-start gap-2 rounded-lg border border-red/40 bg-red2 p-2.5 text-[16px] text-red"
                >
                  <TriangleAlert className="mt-0.5 h-4 w-4 flex-none" />
                  {t("La dirección {n} también la usa {name}", { n: item.dcc_address ?? "", name: duplicate.name })}
                </Link>
              )}
            </Card>
          </div>

          {tractor && item.system === "digital" && <CvCard itemId={item.id} cvs={d.cvs ?? []} />}

          {item.system === "digital" && d.functions && d.functions.length > 0 && (
            <Card className="p-5">
              <SectionTitle
                aside={
                  <span className="font-mono text-[15px] text-fg3">
                    {t("{n} funciones", { n: d.functions.length })}
                  </span>
                }
              >
                {t("Funciones del decoder")}
              </SectionTitle>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {d.functions.map((f) => (
                  <div key={f.key} className="flex items-start gap-2.5 rounded-lg border border-ln bg-s3 px-3 py-2.5">
                    <span className="font-mono font-semibold text-ambtx">{f.key}</span>
                    <span className="text-[17px] leading-snug">{f.label}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </section>
      )}

      <div className="grid gap-3 lg:grid-cols-3">
        <Card className="p-5">
          <SectionTitle>{t("Identificación")}</SectionTitle>
          <dl className="mt-3 flex flex-col gap-2 text-[17px]">
            <Row label={t("Fabricante")} value={item.manufacturer} />
            <Row label={t("Referencia")} value={item.catalog_ref ?? undefined} mono />
            <Row label={t("Año del modelo")} value={d.modelYear?.toString()} />
            <Row label={t("EAN")} value={d.ean} mono />
            <Row label={t("Edición limitada")} value={d.limitedEdition || t("No")} />
          </dl>
        </Card>
        <Card className="p-5">
          <SectionTitle>{t("El tren real")}</SectionTitle>
          <dl className="mt-3 flex flex-col gap-2 text-[17px]">
            <Row label={t("Compañía")} value={item.railway ?? undefined} />
            <Row label={t("Matrícula")} value={item.road_number ?? undefined} mono />
            <Row label={t("Época")} value={item.epoch ?? undefined} />
            <Row label={t("Librea")} value={d.livery} />
            {d.wagonSubtype && <Row label={t("Clase")} value={t(d.wagonSubtype)} />}
            {d.units && <Row label={t("Unidades")} value={String(d.units)} />}
          </dl>
          {d.annotations && (
            <div className="mt-3 border-t border-ln pt-3 text-[17px]">
              <p className="text-fg3">{t("Anotaciones")}</p>
              <p className="mt-1 whitespace-pre-line text-fg2">{d.annotations}</p>
            </div>
          )}
        </Card>
        <Card className="p-5">
          <SectionTitle>{t("Compra")}</SectionTitle>
          <dl className="mt-3 flex flex-col gap-2 text-[17px]">
            {showPrices && (
              <Row
                label={t("Precio")}
                value={item.purchase_price !== null ? money(item.purchase_price, locale, item.currency) : undefined}
              />
            )}
            <Row label={t("Fecha")} value={item.purchase_date ? shortDate(item.purchase_date, locale) : undefined} />
            <Row label={t("Origen")} value={d.origin ? t(labelOf(ORIGINS, d.origin)) : undefined} />
            <Row label={t("Tienda / vendedor")} value={d.seller} />
            <Row label={t("Caja original")} value={d.hasBox === undefined ? undefined : d.hasBox ? t("Sí") : t("No")} />
            <Row
              label={t("Instrucciones")}
              value={d.hasInstructions === undefined ? undefined : d.hasInstructions ? t("Sí") : t("No")}
            />
          </dl>
        </Card>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <LoanCard itemId={item.id} loans={item.item_loans} />
        <DocumentsCard itemId={item.id} userId={userId} documents={item.item_documents} />
        {showRuns && (
          <RunsCard
            itemId={item.id}
            runs={runs.slice(0, RUNS_SHOWN)}
            runCount={runs.length}
            totalMinutes={used.total}
            sinceServiceMinutes={used.sinceService}
            lastService={lastService}
          />
        )}
        {hasBoxes && (
          <BoxCard
            itemId={item.id}
            suggestedName={pieceRef(item)}
            box={box}
            members={boxMembers}
            boxes={otherBoxes}
            candidates={boxCandidates}
          />
        )}
      </div>

      <div className="grid gap-3 lg:grid-cols-[1.2fr_1fr]">
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[19px] font-semibold">{t("Historial")}</h2>
            <div className="flex items-center gap-3">
              {showPrices && eventsTotal > 0 && (
                <span className="font-mono text-[15px] text-fg3">
                  {t("Total {amount}", { amount: money(eventsTotal, locale) })}
                </span>
              )}
              <AddEventForm itemId={item.id} showPrices={showPrices} />
            </div>
          </div>
          {events.length === 0 ? (
            <p className="mt-3 text-[17px] text-fg3">
              {t("Apunta aquí limpiezas, engrases, reparaciones o la digitalización.")}
            </p>
          ) : (
            <ol className="mt-4 flex flex-col gap-4 border-l border-ln pl-4">
              {events.map((e) => (
                <li key={e.id} className="relative">
                  <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-amb bg-bg" />
                  <div className="flex items-start gap-2">
                    <div className="flex-1">
                      <p className="flex flex-wrap items-center gap-2 font-mono text-[15px] text-fg3">
                        {shortDate(e.happened_on, locale)} <Tag>{t(labelOf(EVENT_KINDS, e.kind))}</Tag>
                      </p>
                      <p className="mt-1 font-semibold">{e.title}</p>
                      {e.notes && <p className="text-[17px] text-fg2">{e.notes}</p>}
                    </div>
                    {showPrices && e.cost !== null && <span className="font-mono">{money(e.cost, locale)}</span>}
                    <DeleteEventButton itemId={item.id} eventId={e.id} />
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Card>
        <Card className="p-5">
          <SectionTitle>{t("Notas")}</SectionTitle>
          <p className="mt-3 whitespace-pre-line text-[17px] text-fg2">{item.notes || t("Sin notas.")}</p>
          {item.tags.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {item.tags.map((tag) => (
                <Tag key={tag}>{tag}</Tag>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function Mono({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="px-4 py-3">
      <p className="text-[16px] text-fg3">{label}</p>
      <p className={`mt-0.5 font-mono text-[19px] ${accent ? "text-ambtx" : ""}`}>{value}</p>
    </div>
  );
}

function Spec({ label, value }: { label: string; value?: string }) {
  return (
    <div>
      <dt className="text-[15px] text-fg3">{label}</dt>
      <dd className="font-mono">{value || "—"}</dd>
    </div>
  );
}

function Row({ label, value, mono }: { label: string; value?: string; mono?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-fg3">{label}</dt>
      <dd className={`text-right ${mono ? "font-mono" : ""} ${value ? "" : "text-fg3"}`}>{value || "—"}</dd>
    </div>
  );
}
