import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * The "forgot password" email links here: log the user in and send them to pick a new password.
 * The email template sends `token_hash`, which works in any browser. The older `code` link only
 * works in the browser that asked for the email (it needs a cookie left there), so people who
 * opened it from their mail app on another browser got "link not valid". Both are accepted.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const code = searchParams.get("code");
  const supabase = await createClient();

  let ok = false;
  if (tokenHash) {
    ok = !(await supabase.auth.verifyOtp({ type: "recovery", token_hash: tokenHash })).error;
  } else if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  }
  if (ok) return NextResponse.redirect(`${origin}/ajustes?recuperar=1#contrasena`);
  return NextResponse.redirect(`${origin}/login?error=enlace`);
}
