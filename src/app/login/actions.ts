"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/redirects";
import { siteOrigin } from "@/lib/site";
import { seedDemo } from "@/lib/demo/seed";

export type AuthState = { error?: string; info?: string; email?: string };

const MESSAGES: Record<string, string> = {
  invalid_credentials: "El email o la contraseña no son correctos.",
  email_not_confirmed: "Aún no has confirmado tu email. Revisa tu bandeja de entrada.",
  user_already_exists: "Ya hay una cuenta con ese email. Prueba a entrar.",
  weak_password: "La contraseña es demasiado débil. Usa al menos 8 caracteres.",
  over_email_send_rate_limit: "Se han enviado demasiados emails. Espera unos minutos.",
  over_request_rate_limit: "Demasiados intentos seguidos. Espera un momento y vuelve a probar.",
};

export async function authenticate(prev: AuthState, formData: FormData): Promise<AuthState> {
  const raw = formData.get("mode");
  const mode = raw === "registro" || raw === "recuperar" ? raw : "entrar";
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") ?? "");
  const name = String(formData.get("name") ?? "")
    .trim()
    .slice(0, 60);
  const next = safeNext(formData.get("next"));

  if (mode === "recuperar") return sendResetLink(email);

  // `email` goes back with every error so the form doesn't wipe it.
  if (!email || !password) return { email, error: "Escribe tu email y tu contraseña." };
  if (mode === "registro" && password.length < 8) {
    return { email, error: "La contraseña tiene que tener al menos 8 caracteres." };
  }

  const supabase = await createClient();

  if (mode === "entrar") {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { email, error: MESSAGES[error.code ?? ""] ?? "No se ha podido entrar. Inténtalo de nuevo." };
    redirect(next);
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { name }, emailRedirectTo: `${await siteOrigin()}/auth/callback` },
  });
  if (error) return { email, error: MESSAGES[error.code ?? ""] ?? "No se ha podido crear la cuenta." };

  // If email confirmation is turned off in Supabase we already have a session.
  if (data.session) redirect(next);
  // Supabase answers the same whether or not the email already had an account,
  // so nobody can use this form to find out who's registered.
  return { email, info: "Listo. Si el email es correcto te llegará un enlace para confirmar la cuenta." };
}

/**
 * Emails a link that logs the user in and takes them to Ajustes to pick a new password.
 * The answer is the same whether or not the account exists, so it can't be used to probe emails.
 */
async function sendResetLink(email: string): Promise<AuthState> {
  if (!email) return { error: "Escribe el email de tu cuenta." };
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await siteOrigin()}/auth/recuperar`,
  });
  if (error && MESSAGES[error.code ?? ""]) return { email, error: MESSAGES[error.code ?? ""] };
  return { email, info: "Si hay una cuenta con ese email, te llegará un enlace para cambiar la contraseña." };
}

/**
 * "Ver la demo": a throwaway anonymous account, already filled with an example
 * collection, so anyone can try everything without signing up. Each visitor gets
 * their own, so nobody sees what others did, and the database deletes them after a while.
 */
export async function startDemo(): Promise<AuthState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInAnonymously({ options: { data: { name: "Visitante" } } });
  if (error) {
    return {
      error:
        error.code === "over_request_rate_limit"
          ? "Se han abierto muchas demos seguidas. Espera un rato y vuelve a probar."
          : "Ahora mismo no se puede abrir la demo. Inténtalo más tarde.",
    };
  }
  try {
    await seedDemo(supabase);
  } catch (e) {
    // An empty demo is still usable; just leave a trace of why it came out empty.
    console.error("Demo seed failed", e);
  }
  redirect("/");
}
