import type { SupabaseClient } from "@supabase/supabase-js";
import { TIME_ZONE, todayISO } from "./dates";
import { shortDate } from "./format";
import type { Locale } from "./i18n/config";
import type { T } from "./i18n/translate";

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
    .select("item_id, borrower, due_on, items(name)")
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
  if (userId) {
    loansQ = loansQ.eq("user_id", userId);
    wishesQ = wishesQ.eq("user_id", userId);
    locosQ = locosQ.eq("user_id", userId);
    servicesQ = servicesQ.eq("user_id", userId);
  }
  const [{ data: loans }, { data: wishes }, { data: locos }, { data: services }] = await Promise.all([
    loansQ,
    wishesQ,
    locosQ,
    servicesQ,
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
        ? t("La preventa {name} tenía que llegar el {date}. Pregunta en la tienda.", {
            name: w.name,
            date: date(w.expected_date),
          })
        : t("Tu preventa {name} llega hacia el {date}.", { name: w.name, date: date(w.expected_date) }),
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

  return out.sort((a, b) => Number(b.urgent) - Number(a.urgent));
}
