import type { Metadata } from "next";
import Link from "next/link";
import { Wrench } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { EVENT_KINDS, labelOf } from "@/lib/catalog";
import { money, shortDate } from "@/lib/format";
import { TIME_ZONE, todayISO } from "@/lib/dates";
import { Card, Tag } from "@/components/ui";
import { getT } from "@/lib/i18n/server";
import { pricesShown } from "@/lib/prices";
import { fetchAll } from "@/lib/fetch-all";
import { hoursText, SERVICE_HOURS, usage, type Run } from "@/lib/runs";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Mantenimiento") };
}

type EventRow = {
  id: string;
  item_id: string;
  happened_on: string;
  kind: string;
  title: string;
  cost: number | null;
  notes: string | null;
  items: { name: string } | null;
};

export default async function MantenimientoPage({ searchParams }: PageProps<"/mantenimiento">) {
  const { tipo } = await searchParams;
  const { supabase } = await requireUser();
  const t = await getT();
  const { locale } = t;
  const showPrices = await pricesShown();

  const [{ data: eventsData }, { data: tractorsData }, { data: runsData }] = await Promise.all([
    fetchAll((from, to) =>
      supabase
        .from("item_events")
        .select("id, item_id, happened_on, kind, title, cost, notes, items!inner(name)")
        .order("happened_on", { ascending: false })
        .order("id")
        .range(from, to),
    ),
    supabase.from("items").select("id, name").in("kind", ["locomotora", "automotor"]).neq("status", "vendida"),
    // Empty (with an error) until the migration with hours of use has run.
    fetchAll<Run>((from, to) =>
      supabase.from("item_runs").select("item_id, ran_on, minutes").order("id").range(from, to),
    ),
  ]);
  const all = (eventsData ?? []) as unknown as EventRow[];
  const filter = typeof tipo === "string" && EVENT_KINDS.some((k) => k.id === tipo) ? tipo : "";
  const events = filter ? all.filter((e) => e.kind === filter) : all;

  // Dates are Madrid dates; the server runs in UTC, so work from today's date there.
  const today = todayISO(TIME_ZONE);
  const year = today.slice(0, 4);
  const costYear = all.filter((e) => e.happened_on.startsWith(year)).reduce((s, e) => s + Number(e.cost ?? 0), 0);
  const costAll = all.reduce((s, e) => s + Number(e.cost ?? 0), 0);

  // Locos with no maintenance logged in the last year.
  // Plain string compare of YYYY-MM-DD dates; also fine on 29 February.
  const cutoff = `${Number(year) - 1}${today.slice(4)}`;
  const lastByItem = new Map<string, string>();
  all
    .filter((e) => e.kind === "mantenimiento")
    .forEach((e) => {
      if (!lastByItem.has(e.item_id)) lastByItem.set(e.item_id, e.happened_on);
    });
  const overdue = (tractorsData ?? []).filter((loco) => {
    const last = lastByItem.get(loco.id);
    return !last || last < cutoff;
  });

  // Locos past the advised hours of running since their last service.
  const used = usage(runsData, all);
  const byHours = (tractorsData ?? [])
    .map((loco) => ({ ...loco, minutes: used.get(loco.id)?.sinceService ?? 0 }))
    .filter((loco) => loco.minutes >= SERVICE_HOURS * 60)
    .sort((a, b) => b.minutes - a.minutes);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-[34px] font-bold tracking-tight">{t("Mantenimiento")}</h1>
        <p className="mt-1 text-fg2">
          {t("Todo el historial de tu colección. Se añade desde la ficha de cada artículo.")}
        </p>
      </div>

      <div className={`grid grid-cols-2 gap-3 ${showPrices ? "lg:grid-cols-5" : "lg:grid-cols-3"}`}>
        <Mini label={t("Entradas")} value={String(all.length)} />
        {showPrices && <Mini label={t("Gastado en {year}", { year })} value={money(costYear, locale)} />}
        {showPrices && <Mini label={t("Gastado en total")} value={money(costAll, locale)} />}
        <Mini label={t("Locos sin revisar en 1 año")} value={String(overdue.length)} />
        <Mini label={t("Locos con más de {h} h de uso", { h: SERVICE_HOURS })} value={String(byHours.length)} />
      </div>

      <div className="grid gap-3 xl:grid-cols-[2fr_1fr]">
        <Card className="p-5">
          <div className="flex flex-wrap gap-2" role="navigation" aria-label={t("Filtrar por tipo")}>
            <FilterLink href="/mantenimiento" active={!filter}>
              {t("Todo")}
            </FilterLink>
            {EVENT_KINDS.map((k) => (
              <FilterLink key={k.id} href={`/mantenimiento?tipo=${k.id}`} active={filter === k.id}>
                {t(k.label)}
              </FilterLink>
            ))}
          </div>
          {events.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-12 text-center">
              <Wrench className="h-10 w-10 text-ln2" strokeWidth={1.25} />
              <p className="text-fg2">{filter ? t("Nada apuntado de este tipo.") : t("Nada apuntado todavía.")}</p>
            </div>
          ) : (
            <ol className="mt-5 flex flex-col gap-4 border-l border-ln pl-4">
              {events.map((e) => (
                <li key={e.id} className="relative">
                  <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-amb bg-bg" />
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 font-mono text-[15px] text-fg3">
                        {shortDate(e.happened_on, locale)} <Tag>{t(labelOf(EVENT_KINDS, e.kind))}</Tag>
                      </p>
                      <p className="mt-1 font-semibold">{e.title}</p>
                      <Link href={`/coleccion/${e.item_id}`} className="text-[17px] text-ambtx hover:underline">
                        {e.items?.name}
                      </Link>
                      {e.notes && <p className="text-[17px] text-fg2">{e.notes}</p>}
                    </div>
                    {showPrices && e.cost !== null && <span className="font-mono">{money(e.cost, locale)}</span>}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Card>

        <div className="flex flex-col gap-3">
          <Card className="p-5">
            <h2 className="text-[19px] font-semibold">{t("Para revisar")}</h2>
            <p className="mt-1 text-[16px] text-fg3">
              {t("Locomotoras sin limpieza ni engrase apuntados en el último año.")}
            </p>
            {overdue.length === 0 ? (
              <p className="mt-3 text-grn">{t("Todas al día.")}</p>
            ) : (
              <ul className="mt-3 flex flex-col gap-2 text-[17px]">
                {overdue.slice(0, 15).map((loco) => (
                  <li key={loco.id} className="flex justify-between gap-3">
                    <Link href={`/coleccion/${loco.id}`} className="truncate hover:text-ambtx">
                      {loco.name}
                    </Link>
                    <span className="flex-none font-mono text-[15px] text-fg3">
                      {lastByItem.get(loco.id) ? shortDate(lastByItem.get(loco.id)!, locale) : t("nunca")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card className="p-5">
            <h2 className="text-[19px] font-semibold">{t("Por horas de uso")}</h2>
            <p className="mt-1 text-[16px] text-fg3">
              {t(
                "Locomotoras con más de {h} horas funcionando desde su última limpieza. Las horas se apuntan en la ficha.",
                {
                  h: SERVICE_HOURS,
                },
              )}
            </p>
            {byHours.length === 0 ? (
              <p className="mt-3 text-grn">{t("Ninguna pasa de {h} horas.", { h: SERVICE_HOURS })}</p>
            ) : (
              <ul className="mt-3 flex flex-col gap-2 text-[17px]">
                {byHours.slice(0, 15).map((loco) => (
                  <li key={loco.id} className="flex justify-between gap-3">
                    <Link href={`/coleccion/${loco.id}`} className="truncate hover:text-ambtx">
                      {loco.name}
                    </Link>
                    <span className="flex-none font-mono text-[15px] text-red">{hoursText(loco.minutes)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

function FilterLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`inline-flex h-9 items-center rounded-full border px-3 text-[16px] ${active ? "border-amb bg-amb2 text-ambtx" : "border-ln2 text-fg2 hover:text-fg"}`}
    >
      {children}
    </Link>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <Card className="p-4">
      <p className="text-[17px] text-fg2">{label}</p>
      <p className="mt-1 font-display text-[24px] font-bold">{value}</p>
    </Card>
  );
}
