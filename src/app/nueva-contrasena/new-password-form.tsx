"use client";

import { useActionState } from "react";
import { btn, Label } from "@/components/ui";
import type { SettingsState } from "@/app/(app)/ajustes/actions";
import { useT } from "@/lib/i18n/client";
import { PasswordInput } from "@/components/password-input";
import { setNewPassword } from "./actions";

export function NewPasswordForm() {
  const t = useT();
  const [state, action, pending] = useActionState<SettingsState, FormData>(setNewPassword, {});
  return (
    <form action={action} className="flex w-full flex-col gap-4">
      <div>
        <Label htmlFor="pw" hint={t("mínimo 8")}>
          {t("Nueva contraseña")}
        </Label>
        <PasswordInput id="pw" name="password" minLength={8} required autoFocus purpose="new" />
      </div>
      <div>
        <Label htmlFor="pw2">{t("Repítela")}</Label>
        <PasswordInput id="pw2" name="repeat" minLength={8} required purpose="new" />
      </div>
      {state.error && (
        <p role="alert" className="rounded-[10px] border border-red/40 bg-red2 px-3 py-2.5 text-[17px] text-red">
          {state.error}
        </p>
      )}
      <button className={`${btn.primary} w-full`} disabled={pending}>
        {pending ? t("Guardando…") : t("Guardar y entrar")}
      </button>
    </form>
  );
}
