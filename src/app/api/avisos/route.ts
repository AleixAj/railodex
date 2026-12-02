import type { NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { remindersFor, type Reminder } from "@/lib/reminders";
import { TIME_ZONE, todayISO } from "@/lib/dates";
import { siteOrigin } from "@/lib/site";
import { makeT } from "@/lib/i18n/translate";

// The app doesn't store each person's language, so the emails go out in Spanish.
const t = makeT({});

// Runs once a day (see vercel.json). Sends each person who asked for it a short
// email with their reminders, at most once a week, and only when there's something.

const DAYS_BETWEEN_EMAILS = 7;

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const serviceKey = process.env.SUPABASE_SECRET_KEY;
  const resendKey = process.env.RESEND_API_KEY;
  if (!secret || !serviceKey || !resendKey || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return Response.json({ error: "Faltan variables de entorno" }, { status: 503 });
  }
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "No autorizado" }, { status: 401 });
  }

  // The secret key skips RLS, so every query below filters by user on purpose.
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const today = todayISO(TIME_ZONE);
  const since = new Date(Date.now() - DAYS_BETWEEN_EMAILS * 86_400_000).toISOString().slice(0, 10);
  const origin = await siteOrigin();

  const { data: people } = await admin
    .from("user_settings")
    .select("user_id, last_reminder_on")
    .eq("email_reminders", true)
    .or(`last_reminder_on.is.null,last_reminder_on.lte.${since}`);

  let sent = 0;
  for (const person of people ?? []) {
    const reminders = await remindersFor(admin, { t, locale: "es", userId: person.user_id });
    if (reminders.length === 0) continue;
    const { data: user } = await admin.auth.admin.getUserById(person.user_id);
    const email = user?.user?.email;
    if (!email) continue;

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.REMINDERS_FROM ?? "Railodex <avisos@railodex.app>",
        to: email,
        subject: reminders.length === 1 ? "Railodex: tienes 1 aviso" : `Railodex: tienes ${reminders.length} avisos`,
        html: emailHtml(reminders, origin),
        text: reminders.map((r) => `- ${r.text}`).join("\n") + `\n\nAbre Railodex: ${origin}`,
      }),
    });
    if (!res.ok) continue;
    await admin.from("user_settings").update({ last_reminder_on: today }).eq("user_id", person.user_id);
    sent++;
  }
  return Response.json({ sent });
}

const escape = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function emailHtml(list: Reminder[], origin: string) {
  const rows = list
    .map(
      (r) =>
        `<li style="margin:0 0 12px;font-size:18px;line-height:1.5;color:${r.urgent ? "#b3261e" : "#1a1714"}">` +
        `<a href="${origin}${r.href}" style="color:inherit">${escape(r.text)}</a></li>`,
    )
    .join("");
  return `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:24px">
<h1 style="font-size:24px;margin:0 0 16px">Avisos de tu colección</h1>
<ul style="padding-left:20px;margin:0 0 24px">${rows}</ul>
<p style="font-size:16px;color:#555">Puedes dejar de recibir estos emails en Railodex → Ajustes → Avisos.</p>
</div>`;
}
