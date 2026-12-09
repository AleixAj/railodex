// Hours of use. Makers like Märklin, Roco or ESU advise cleaning and oiling a loco
// every 20 to 40 hours of running, so 20 is the point where Railodex starts to remind.

export const SERVICE_HOURS = 20;

/** History entries that count as a service (cleaning, oiling or a repair). */
export const SERVICE_KINDS = ["mantenimiento", "reparacion"] as const;

export type Run = { item_id: string; ran_on: string; minutes: number };
export type ServiceEvent = { item_id: string; happened_on: string; kind: string };

/** Last service date for each piece. */
export function lastServices(events: ServiceEvent[]) {
  const last = new Map<string, string>();
  for (const e of events) {
    if (!(SERVICE_KINDS as readonly string[]).includes(e.kind)) continue;
    const prev = last.get(e.item_id);
    if (!prev || e.happened_on > prev) last.set(e.item_id, e.happened_on);
  }
  return last;
}

/**
 * Minutes of running per piece: in total, and since its last service.
 * A session on the same day as the service counts as before it.
 */
export function usage(runs: Run[], events: ServiceEvent[]) {
  const last = lastServices(events);
  const out = new Map<string, { total: number; sinceService: number }>();
  for (const r of runs) {
    const u = out.get(r.item_id) ?? { total: 0, sinceService: 0 };
    u.total += r.minutes;
    const service = last.get(r.item_id);
    if (!service || r.ran_on > service) u.sinceService += r.minutes;
    out.set(r.item_id, u);
  }
  return out;
}

/** "3 h 15 min", "45 min", "12 h". */
export function hoursText(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}
