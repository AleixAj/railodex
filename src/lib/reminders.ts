import type { SupabaseClient } from "@supabase/supabase-js";
import { TIME_ZONE, todayISO } from "./dates";
import { shortDate } from "./format";
import type { Locale } from "./i18n/config";
import type { T } from "./i18n/translate";
import { SERVICE_HOURS, SERVICE_KINDS, usage, type Run, type ServiceEvent } from "./runs";
import { fetchAll } from "./fetch-all";

export type Reminder = {
  kind: "prestamo" | "preventa" | "revision";
  /** Red when something is already late, amber when it's coming up. */
  urgent: boolean;
  text: string;
  href: string;
};

function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * What needs the collector's attention: loans past (or near) their return date,
 * pre-orders arriving within two weeks and locos with no service in a year.
 * Used on Inicio and for the email summary. `userId` is only needed with the
 * secret key, which sees everyone's rows. Texts come out in the language of `t`.
 */
export async function remindersFor(
  supabase: SupabaseClient,
  { t, locale, userId }: { t: T; locale: Locale; userId?: string },
): Promise<Reminder[]> {
  const date = (iso: string) => shortDate(iso, locale);
  const today = todayISO(TIME_ZONE);
  const soon = addDays(today, 7);
  const twoWeeks = addDays(today, 14);
  const yearAgo = `${Number(today.slice(0, 4)) - 1}${today.slice(4)}`;
  let loansQ = supabase
    .from("item_loans")
    // !inner drops loans of pieces in the bin (RLS hides them; the secret key filters below).
    .select(
      userId
        ? "item_id, borrower, due_on, items!inner(name, deleted_at)"
        : "item_id, borrower, due_on, items!inner(name)",
    )
    .is("returned_on", null)
    .not("due_on", "is", null)
    .lte("due_on", soon);
  let wishesQ = supabase
    .from("wishes")
    .select("name, expected_date")
    .eq("status", "reservada")
    .not("expected_date", "is", null)
    .lte("expected_date", twoWeeks);
  let locosQ = supabase
    .from("items")
    .select("id, name, created_at")
    .in("kind", ["locomotora", "automotor"])
    .eq("status", "coleccion");
  let servicesQ = supabase
    .from("item_events")
    .select("item_id, happened_on")
    .eq("kind", "mantenimiento")
    .gte("happened_on", yearAgo);
  // Hours of use and every service, to warn about locos past SERVICE_HOURS of running.
  // Paged (fetchAll): a busy loco can log more sessions than one 1000-row answer holds.
  const runsQ = () => {
    const q = supabase.from("item_runs").select("item_id, ran_on, minutes");
    return userId ? q.eq("user_id", userId) : q;
  };
  const allServicesQ = () => {
    const q = supabase
      .from("item_events")
      .select("item_id, happened_on, kind")
      .in("kind", [...SERVICE_KINDS]);
    return userId ? q.eq("user_id", userId) : q;
  };
  if (userId) {
    // The secret key skips RLS, so leave out pieces in the bin by hand.
    loansQ = loansQ.eq("user_id", userId).is("items.deleted_at", null);
    wishesQ = wishesQ.eq("user_id", userId);
    locosQ = locosQ.eq("user_id", userId).is("deleted_at", null);
    servicesQ = servicesQ.eq("user_id", userId);
  }
  const [
    { data: loans },
    { data: wishes },
    { data: locos },
    { data: services },
    { data: runs },
    { data: allServices },
  ] = await Promise.all([
    loansQ,
    wishesQ,
    locosQ,
    servicesQ,
    fetchAll<Run>((from, to) => runsQ().order("id").range(from, to)),
    fetchAll<ServiceEvent>((from, to) => allServicesQ().order("id").range(from, to)),
  ]);

  const out: Reminder[] = [];

  for (const l of (loans ?? []) as unknown as {
    item_id: string;
    borrower: string;
    due_on: string;
    items: { name: string } | null;
  }[]) {
    const name = l.items?.name ?? t("Un artículo");
    const late = l.due_on < today;
    out.push({
      kind: "prestamo",
      urgent: late,
      text: late
        ? t("{who} tenía que devolverte {name} el {date}.", { who: l.borrower, name, date: date(l.due_on) })
        : t("{who} te devuelve {name} el {date}.", { who: l.borrower, name, date: date(l.due_on) }),
      href: `/coleccion/${l.item_id}`,
    });
  }

  for (const w of wishes ?? []) {
    const late = w.expected_date < today;
    out.push({
      kind: "preventa",
      urgent: false,
      text: late
        ? t("La reserva {name} tenía que llegar el {date}. Pregunta en la tienda.", {
            name: w.name,
            date: date(w.expected_date),
          })
        : t("Tu reserva {name} llega hacia el {date}.", { name: w.name, date: date(w.expected_date) }),
      href: "/deseos",
    });
  }

  // Pieces added less than a year ago haven't had time to need a service yet.
  const serviced = new Set((services ?? []).map((s) => s.item_id));
  const due = (locos ?? []).filter((l) => !serviced.has(l.id) && l.created_at.slice(0, 10) < yearAgo);
  if (due.length === 1) {
    out.push({
      kind: "revision",
      urgent: false,
      text: t("{name} lleva más de un año sin limpieza ni engrase.", { name: due[0].name }),
      href: `/coleccion/${due[0].id}`,
    });
  } else if (due.length > 1) {
    out.push({
      kind: "revision",
      urgent: false,
      text: t("{n} locomotoras llevan más de un año sin limpieza ni engrase.", { n: due.length }),
      href: "/mantenimiento",
    });
  }

  // Past the advised hours of running since the last service (only locos still in the collection).
  const used = usage(runs, allServices);
  const worn = (locos ?? []).filter((l) => (used.get(l.id)?.sinceService ?? 0) >= SERVICE_HOURS * 60);
  if (worn.length === 1) {
    out.push({
      kind: "revision",
      urgent: false,
      text: t("{name} lleva más de {h} horas de uso sin limpieza ni engrase.", {
        name: worn[0].name,
        h: SERVICE_HOURS,
      }),
      href: `/coleccion/${worn[0].id}`,
    });
  } else if (worn.length > 1) {
    out.push({
      kind: "revision",
      urgent: false,
      text: t("{n} locomotoras llevan más de {h} horas de uso sin limpieza ni engrase.", {
        n: worn.length,
        h: SERVICE_HOURS,
      }),
      href: "/mantenimiento",
    });
  }

  return out.sort((a, b) => Number(b.urgent) - Number(a.urgent));
}
