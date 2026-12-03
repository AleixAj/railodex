"use client";

import { useActionState, useState } from "react";
import { PlayCircle } from "lucide-react";
import { authenticate, startDemo, type AuthState } from "./actions";
import { btn, field, Label } from "@/components/ui";
import { useT } from "@/lib/i18n/client";
import { PasswordInput } from "@/components/password-input";

type Mode = "entrar" | "registro" | "recuperar";

export function LoginForm({ notice, info, next }: { notice?: string; info?: string; next: string }) {
  const t = useT();
  const [mode, setMode] = useState<Mode>("entrar");
  const [state, action, pending] = useActionState<AuthState, FormData>(async (prev, formData) => {
    const result = await authenticate(prev, formData);
    // After signing up, switch to "Entrar" so they can log in once they've confirmed.
    if (result.info && formData.get("mode") === "registro") setMode("entrar");
    return result;
  }, {});

  const error = state.error ?? notice;
  const message = state.info ?? (state.error ? undefined : info);

  return (
    <div className="w-full max-w-[420px]">
      <div className="mb-6 grid grid-cols-2 rounded-[12px] border border-ln bg-s1 p-1" role="tablist">
        {(["entrar", "registro"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m || (m === "entrar" && mode === "recuperar")}
            onClick={() => setMode(m)}
            className={`h-10 rounded-[9px] text-[17px] font-medium ${mode === m || (m === "entrar" && mode === "recuperar") ? "bg-s2 text-fg" : "text-fg3 hover:text-fg"}`}
          >
            {m === "entrar" ? t("Entrar") : t("Crear cuenta")}
          </button>
        ))}
      </div>

      <form action={action} className="flex flex-col gap-4">
        <input type="hidden" name="mode" value={mode} />
        <input type="hidden" name="next" value={next} />
        {mode === "registro" && (
          <div>
            <Label htmlFor="name">{t("Tu nombre")}</Label>
            <input
              id="name"
              name="name"
              autoComplete="name"
              maxLength={60}
              className={field}
              placeholder={t("p. ej. Javier")}
            />
          </div>
        )}
        <div>
          <Label htmlFor="email">{t("Email")}</Label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            defaultValue={state.email}
            className={field}
          />
        </div>
        {mode === "recuperar" ? (
          <p className="text-[17px] text-fg2">
            {t("Te enviaremos un enlace para entrar y elegir una contraseña nueva.")}{" "}
            <button type="button" onClick={() => setMode("entrar")} className="text-ambtx hover:underline">
              {t("Volver")}
            </button>
          </p>
        ) : (
          <div>
            <Label htmlFor="password" hint={mode === "registro" ? t("mínimo 8 caracteres") : undefined}>
              {t("Contraseña")}
            </Label>
            <PasswordInput
              id="password"
              name="password"
              required
              minLength={mode === "registro" ? 8 : undefined}
              purpose={mode === "registro" ? "new" : "current"}
              // A fresh field per mode: sign-up and sign-in fields behave differently.
              key={mode}
            />
            {mode === "entrar" && (
              <button
                type="button"
                onClick={() => setMode("recuperar")}
                className="mt-2 text-[16px] text-fg3 hover:text-ambtx"
              >
                {t("¿Has olvidado la contraseña?")}
              </button>
            )}
          </div>
        )}

        {error && (
          <p role="alert" className="rounded-[10px] border border-red/40 bg-red2 px-3 py-2.5 text-[17px] text-red">
            {error}
          </p>
        )}
        {message && (
          <p role="status" className="rounded-[10px] border border-grn/40 bg-grn2 px-3 py-2.5 text-[17px] text-grn">
            {message}
          </p>
        )}

        <button className={`${btn.primary} mt-1 h-12`} disabled={pending}>
          {pending
            ? t("Un momento…")
            : mode === "entrar"
              ? t("Entrar")
              : mode === "registro"
                ? t("Crear cuenta gratis")
                : t("Enviarme el enlace")}
        </button>
      </form>

      <DemoButton />
    </div>
  );
}

function DemoButton() {
  const t = useT();
  const [state, action, pending] = useActionState<AuthState, FormData>(() => startDemo(), {});
  return (
    <form action={action} className="mt-8 flex flex-col gap-3 border-t border-ln pt-6">
      <p className="text-center text-[17px] text-fg2">{t("¿Quieres verla antes de crear una cuenta?")}</p>
      <button
        className="inline-flex h-12 min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-[#ff7a1a] bg-s1 px-5 text-[17px] font-semibold text-fg shadow-[0_0_10px_rgba(255,122,26,0.55),0_0_22px_rgba(255,122,26,0.25)] press hover:bg-s2 hover:shadow-[0_0_14px_rgba(255,122,26,0.75),0_0_30px_rgba(255,122,26,0.35)] disabled:cursor-not-allowed disabled:opacity-50"
        disabled={pending}
      >
        <PlayCircle className="h-5 w-5" /> {pending ? t("Preparando la demo…") : t("Ver la demo sin cuenta")}
      </button>
      <p className="text-center text-[16px] text-fg3">
        {t("Con una colección de ejemplo. Puedes tocarlo todo; se borra al salir.")}
      </p>
      {state.error && (
        <p role="alert" className="rounded-[10px] border border-red/40 bg-red2 px-3 py-2.5 text-[17px] text-red">
          {state.error}
        </p>
      )}
    </form>
  );
}
