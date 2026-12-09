import Link from "next/link";
import { after } from "next/server";
import { BellRing, ChevronRight, FileUp, Handshake, Library, PackageCheck, Plus, Heart, Wrench } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { remindersFor, type Reminder } from "@/lib/reminders";
import { coversOf } from "@/lib/photos";
import { EPOCHS, KINDS, scaleInfo, labelOf, EVENT_KINDS } from "@/lib/catalog";
import { completeness, longToday, money, shortDate } from "@/lib/format";
import type { Item, ItemEvent } from "@/lib/types";
import { CountUp } from "@/components/count-up";
import { Card, EmptyState, PhotoBox, ScaleBadge, SectionTitle } from "@/components/ui";
import { getT } from "@/lib/i18n/server";
import { pricesShown } from "@/lib/prices";
import { purgeTrash } from "@/lib/trash";
import { fetchAll } from "@/lib/fetch-all";
import type { T } from "@/lib/i18n/translate";

export default async function InicioPage() {
  const { supabase, name } = await requireUser();
  const t = await getT();
  const { locale } = t;
  const showPrices = await pricesShown();
  // Pieces that have been in the bin over 30 days go for good, once the page is sent.
  after(() => purgeTrash(supabase, null).catch(() => undefined));

  // Everything in one go; these queries don't depend on each other.
  const [{ data: itemsData }, { data: eventsData }, { data: reservedWishes }, reminders] = await Promise.all([
    fetchAll((from, to) =>
      supabase
        .from("items")
        .select(
          "id, kind, name, manufacturer, catalog_ref, scale, epoch, railway, road_number, system, dcc_address, condition, status, purchase_price, purchase_date, estimated_value, location, details, created_at, item_photos(path, position)",
        )
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, to),
    ),
    supabase
      .from("item_events")
      .select("id, item_id, happened_on, kind, title, cost, items!inner(name)")
      .order("happened_on", { ascending: false })
      .limit(4),
    supabase
      .from("wishes")
      .select("id, name, manufacturer, catalog_ref, expected_date")
      .eq("status", "reservada")
      .order("expected_date", { ascending: true, nullsFirst: false })
      .limit(4),
    remindersFor(supabase, { t, locale }),
  ]);

  const items = (itemsData ?? []) as Item[];
  const owned = items.filter((i) => i.status !== "vendida");
  const events = (eventsData ?? []) as unknown as (ItemEvent & { items: { name: string } | null })[];
  const latest = owned.slice(0, 5);
  const covers = coversOf(latest);

  const invested = owned.reduce((s, i) => s + Number(i.purchase_price ?? 0), 0);
  const value = owned.reduce((s, i) => s + Number(i.estimated_value ?? i.purchase_price ?? 0), 0);
  const avgComplete = owned.length
    ? Math.round(owned.reduce((s, i) => s + completeness(i, i.item_photos?.length ?? 0), 0) / owned.length)
    : 0;

  const addresses = owned.filter((i) => i.dcc_address !== null);
  const byAddress = new Map<number, number>();
  addresses.forEach((i) => byAddress.set(i.dcc_address!, (byAddress.get(i.dcc_address!) ?? 0) + 1));
  const duplicated = [...byAddress.entries()].filter(([, n]) => n > 1).map(([a]) => a);

  const countBy = (key: (i: Item) => string | null) => {
    const m = new Map<string, number>();
    owned.forEach((i) => {
      const k = key(i);
      if (k) m.set(k, (m.get(k) ?? 0) + 1);
    });
    return m;
  };
  const byScale = [...countBy((i) => i.scale).entries()].sort((a, b) => b[1] - a[1]);
  const byKind = countBy((i) => i.kind);
  const byEpoch = countBy((i) => i.epoch);
  const digital = owned.filter((i) => i.system === "digital").length;
  const preorders = items.filter((i) => i.status === "preventa");
  const firstName = name.split(" ")[0];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-[38px] font-bold tracking-tight">
          {firstName ? t("Hola, {name}", { name: firstName }) : t("Tu colección")}
        </h1>
        <p className="mt-1 text-[18px] text-fg2 first-letter:uppercase">{longToday(locale)}</p>
      </div>

      <div className="stagger grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <QuickAction
          href="/anadir"
          icon={Plus}
          title={t("Añadir un artículo")}
          text={t("Busca la referencia o rellénala a mano")}
          primary
        />
        <QuickAction
          href="/coleccion"
          icon={Library}
          title={t("Ver mi colección")}
          text={plural(t, owned.length, "{n} artículo", "{n} artículos")}
        />
        <QuickAction
          href="/deseos"
          icon={Heart}
          title={t("Reservas de compra")}
          text={t("Lo que quieres y lo que esperas")}
        />
        <QuickAction href="/importar" icon={FileUp} title={t("Importar mi lista")} text={t("Desde Excel o CSV")} />
      </div>

      {reminders.length > 0 && <Reminders list={reminders} t={t} />}

      {owned.length === 0 ? (
        <EmptyState
          title={t("Tu vitrina está vacía")}
          text={t(
            "Añade tu primera locomotora o vagón. Solo hacen falta el tipo, el fabricante y la escala; lo demás lo puedes completar después.",
          )}
          action={{ href: "/anadir", label: t("Añadir mi primer artículo") }}
        />
      ) : (
        <>
          <div className="stagger grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Stat
              label={t("Artículos en colección")}
              value={<CountUp value={owned.length} />}
              sub={`${plural(t, owned.filter((i) => i.kind === "locomotora" || i.kind === "automotor").length, "{n} tractora", "{n} tractoras")} · ${plural(t, owned.filter((i) => i.kind === "coche" || i.kind === "vagon").length, "{n} remolcada", "{n} remolcadas")}`}
            />
            {showPrices ? (
              <Stat
                label={t("Valor estimado")}
                value={<CountUp value={value} format="money" />}
                sub={t("Invertido {amount}", { amount: money(invested, locale) })}
              />
            ) : (
              <Stat
                label={t("Fabricantes")}
                value={<CountUp value={new Set(owned.map((i) => i.manufacturer).filter(Boolean)).size} />}
                sub={plural(t, byScale.length, "{n} escala", "{n} escalas")}
              />
            )}
            <Stat
              label={t("Ficha completa (media)")}
              value={<CountUp value={avgComplete} format="pct" />}
              sub={t("Completa las fichas desde cada artículo")}
            />
            <Stat
              label={t("Direcciones digitales")}
              value={<CountUp value={addresses.length} />}
              sub={
                duplicated.length ? t("Duplicadas: {list}", { list: duplicated.join(", ") }) : t("Ninguna duplicada")
              }
              alert={duplicated.length > 0}
            />
          </div>

          <div className="stagger grid gap-3 lg:grid-cols-2 xl:grid-cols-4">
            <Card className="p-5">
              <SectionTitle
                aside={
                  <span className="font-mono text-[15px] text-fg3">
                    {plural(t, owned.length, "{n} artículo", "{n} artículos")}
                  </span>
                }
              >
                {t("Por escala")}
              </SectionTitle>
              <div className="mt-4 h-3 overflow-hidden rounded-full bg-s2">
                <div className="bar-grow flex h-full">
                  {byScale.map(([s, n]) => (
                    <div
                      key={s}
                      style={{ width: `${(n / owned.length) * 100}%`, background: scaleInfo(s)?.color ?? "var(--fg3)" }}
                    />
                  ))}
                </div>
              </div>
              <ul className="mt-4 flex flex-col gap-2">
                {byScale.map(([s, n]) => (
                  <li key={s} className="flex items-center gap-2 text-[17px]">
                    <ScaleBadge scale={s} />
                    <span className="font-mono text-[15px] text-fg3">{scaleInfo(s)?.ratio}</span>
                    <span className="ml-auto font-mono">{n}</span>
                  </li>
                ))}
              </ul>
            </Card>

            <Card className="p-5">
              <SectionTitle>{t("Por tipo")}</SectionTitle>
              <ul className="mt-4 flex flex-col gap-3">
                {KINDS.filter((k) => byKind.get(k.id)).map((k) => (
                  <li key={k.id}>
                    <div className="flex justify-between text-[17px]">
                      <span>{t(k.label)}</span>
                      <span className="font-mono">{byKind.get(k.id)}</span>
                    </div>
                    <div className="mt-1.5 h-2.5 rounded-full bg-s2">
                      <div
                        className="bar-grow h-full rounded-full bg-amb"
                        style={{ width: `${((byKind.get(k.id) ?? 0) / owned.length) * 100}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </Card>

            <Card className="p-5">
              <SectionTitle>{t("Por época NEM")}</SectionTitle>
              <EpochBars counts={byEpoch} />
            </Card>

            <Card className="p-5">
              <SectionTitle>{t("Digital / analógico")}</SectionTitle>
              <Donut pct={Math.round((digital / owned.length) * 100)} />
              <ul className="mt-3 flex flex-col gap-1.5 text-[17px]">
                <li className="flex justify-between">
                  <span className="flex items-center gap-2">
                    <i className="h-2.5 w-2.5 rounded-sm bg-amb" />
                    {t("Digital")}
                  </span>
                  <span className="font-mono">{digital}</span>
                </li>
                <li className="flex justify-between">
                  <span className="flex items-center gap-2">
                    <i className="h-2.5 w-2.5 rounded-sm bg-ln2" />
                    {t("Analógico")}
                  </span>
                  <span className="font-mono">{owned.filter((i) => i.system === "analogico").length}</span>
                </li>
                <li className="flex justify-between text-fg3">
                  <span>{t("Sin indicar")}</span>
                  <span className="font-mono">{owned.filter((i) => !i.system).length}</span>
                </li>
              </ul>
            </Card>
          </div>

          <div className="grid gap-3 xl:grid-cols-[2fr_1fr]">
            <Card className="p-5">
              <SectionTitle
                aside={
                  <Link href="/coleccion" className="text-[17px] text-ambtx hover:underline">
                    {t("Ver colección")}
                  </Link>
                }
              >
                {t("Últimos añadidos")}
              </SectionTitle>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {latest.map((i) => (
                  <Link key={i.id} href={`/coleccion/${i.id}`} className="group zoom-on-hover rounded-lg">
                    <div className="relative aspect-[4/3] overflow-hidden rounded-lg border border-ln transition-[border-color] duration-200 group-hover:border-ln2">
                      <PhotoBox src={covers[i.id]} alt={i.name} kind={i.kind} />
                    </div>
                    <p className="mt-2 truncate text-[17px] font-semibold group-hover:text-ambtx">{i.name}</p>
                    {/* The badge sat on the photo before, where its tinted colours got lost. */}
                    <div className="mt-1 flex min-w-0 items-center gap-1.5">
                      <ScaleBadge scale={i.scale} />
                      <p className="truncate font-mono text-[15px] text-fg3">
                        {[i.manufacturer, i.catalog_ref].filter(Boolean).join(" ")}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </Card>

            <div className="flex flex-col gap-3">
              <Card className="p-5">
                <SectionTitle>{t("Historial reciente")}</SectionTitle>
                {events.length === 0 ? (
                  <p className="mt-3 text-[17px] text-fg3">
                    {t("Aún no hay mantenimientos apuntados. Se añaden desde la ficha de cada artículo.")}
                  </p>
                ) : (
                  <ul className="mt-3 flex flex-col gap-3">
                    {events.map((e) => (
                      <li key={e.id}>
                        <Link href={`/coleccion/${e.item_id}`} className="block hover:text-ambtx">
                          <p className="text-[17px] font-semibold">{e.title}</p>
                          <p className="text-[16px] text-fg3">
                            {t(labelOf(EVENT_KINDS, e.kind))} · {e.items?.name} · {shortDate(e.happened_on, locale)}
                          </p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
              {(preorders.length > 0 || (reservedWishes ?? []).length > 0) && (
                <Card className="p-5">
                  <SectionTitle
                    aside={
                      <Link href="/deseos" className="text-[17px] text-ambtx hover:underline">
                        {t("Ver todas")}
                      </Link>
                    }
                  >
                    {t("Reservas pendientes")}
                  </SectionTitle>
                  <ul className="mt-3 flex flex-col gap-3">
                    {(reservedWishes ?? []).map((w) => (
                      <li key={w.id}>
                        <Link href="/deseos" className="block hover:text-ambtx">
                          <p className="text-[17px] font-semibold">{w.name}</p>
                          <p className="font-mono text-[15px] text-fg3">
                            {[w.manufacturer, w.catalog_ref].filter(Boolean).join(" ")}
                            {w.expected_date
                              ? ` · ${t("llega {date}", { date: shortDate(w.expected_date, locale) })}`
                              : ""}
                          </p>
                        </Link>
                      </li>
                    ))}
                    {preorders.slice(0, 4).map((p) => (
                      <li key={p.id}>
                        <Link href={`/coleccion/${p.id}`} className="block hover:text-ambtx">
                          <p className="text-[17px] font-semibold">{p.name}</p>
                          <p className="font-mono text-[15px] text-fg3">
                            {p.manufacturer} {p.catalog_ref}
                          </p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function plural(t: T, n: number, one: string, many: string) {
  return t(n === 1 ? one : many, { n });
}

function QuickAction({
  href,
  icon: Icon,
  title,
  text,
  primary,
}: {
  href: string;
  icon: typeof Plus;
  title: string;
  text: string;
  primary?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`press lift card-surface flex items-center gap-4 rounded-2xl border p-4 sm:p-5 ${
        primary ? "border-amb/60 bg-amb2 hover:border-amb" : "border-ln bg-s1 hover:border-ln2"
      }`}
    >
      <span
        className={`flex h-12 w-12 flex-none items-center justify-center rounded-[10px] ${primary ? "bg-amb text-[#1a1714]" : "bg-s2 text-fg2"}`}
      >
        <Icon className="h-6 w-6" strokeWidth={1.75} />
      </span>
      <span className="min-w-0">
        <span className="flex items-center gap-2 text-[19px] font-semibold">{title}</span>
        <span className="block text-[17px] text-fg2">{text}</span>
      </span>
    </Link>
  );
}

function Stat({ label, value, sub, alert }: { label: string; value: React.ReactNode; sub: string; alert?: boolean }) {
  return (
    <Card className="p-4 sm:p-5">
      <p className="text-[16px] text-fg2 sm:text-[17px]">{label}</p>
      <p className="mt-1 font-display text-[26px] font-bold tracking-tight sm:text-[34px]">{value}</p>
      <p className={`text-[16px] ${alert ? "text-red" : "text-fg3"}`}>{sub}</p>
    </Card>
  );
}

function EpochBars({ counts }: { counts: Map<string, number> }) {
  const max = Math.max(1, ...counts.values());
  return (
    <div className="mt-4 flex h-[150px] items-end gap-2">
      {EPOCHS.map((e, index) => {
        const n = counts.get(e) ?? 0;
        return (
          <div key={e} className="flex flex-1 flex-col items-center gap-1">
            <span className="font-mono text-[14px] text-fg3">{n || ""}</span>
            <div
              className="bar-rise w-full rounded-t-md bg-amb"
              style={{
                height: `${(n / max) * 100}px`,
                opacity: n ? 1 : 0.15,
                minHeight: 3,
                ["--i" as string]: index,
              }}
            />
            <span className="font-mono text-[15px] text-fg2">{e}</span>
          </div>
        );
      })}
    </div>
  );
}

function Donut({ pct }: { pct: number }) {
  const r = 38;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative mx-auto mt-3 h-[120px] w-[120px]">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--s2)" strokeWidth="12" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="var(--amb)"
          strokeWidth="12"
          strokeLinecap={pct > 0 && pct < 100 ? "round" : "butt"}
          className="ring-draw"
          style={{ strokeDasharray: `${(pct / 100) * c} ${c}` }}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-display text-[22px] font-bold">
        <CountUp value={pct} format="pct" />
      </span>
    </div>
  );
}

const REMINDER_ICONS = { prestamo: Handshake, preventa: PackageCheck, revision: Wrench };

function Reminders({ list, t }: { list: Reminder[]; t: T }) {
  return (
    <Card className="appear p-5">
      <SectionTitle>
        <span className="flex items-center gap-2">
          <BellRing className="h-5 w-5 text-ambtx" /> {t("Avisos")}
        </span>
      </SectionTitle>
      <ul className="mt-3 flex flex-col gap-2">
        {list.map((r, i) => {
          const Icon = REMINDER_ICONS[r.kind];
          return (
            <li key={i}>
              <Link
                href={r.href}
                className={`press flex min-h-14 items-center gap-3 rounded-xl border px-4 py-3 text-[17px] hover:border-fg3 ${
                  r.urgent ? "border-red/50 bg-red2" : "border-ln bg-s3"
                }`}
              >
                <Icon className={`h-6 w-6 flex-none ${r.urgent ? "text-red" : "text-ambtx"}`} />
                <span className="flex-1">{r.text}</span>
                <ChevronRight className="h-5 w-5 flex-none text-fg3" />
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
