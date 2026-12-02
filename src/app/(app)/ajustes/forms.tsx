"use client";

import { useActionState } from "react";
import { btn, field, Label } from "@/components/ui";
import { updateName, updatePassword, type SettingsState } from "./actions";
import { useT } from "@/lib/i18n/client";

function Feedback({ state }: { state: SettingsState }) {
  if (state.error)
    return (
      <p role="alert" className="text-[17px] text-red">
        {state.error}
      </p>
    );
  if (state.ok)
    return (
      <p role="status" className="text-[17px] text-grn">
        {state.ok}
      </p>
    );
  return null;
}

export function NameForm({ name }: { name: string }) {
  const t = useT();
  const [state, action, pending] = useActionState<SettingsState, FormData>(updateName, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <div>
        <Label htmlFor="name">{t("Nombre")}</Label>
        <input
          id="name"
          name="name"
          defaultValue={state.name ?? name}
          maxLength={60}
          autoComplete="name"
          className={field}
        />
      </div>
      <Feedback state={state} />
      <button className={`${btn.secondary} self-start`} disabled={pending}>
        {pending ? t("Guardando…") : t("Guardar nombre")}
      </button>
    </form>
  );
}

export function PasswordForm() {
  const t = useT();
  const [state, action, pending] = useActionState<SettingsState, FormData>(updatePassword, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="pw" hint={t("mínimo 8")}>
            {t("Nueva contraseña")}
          </Label>
          <input
            id="pw"
            name="password"
            type="password"
            minLength={8}
            required
            autoComplete="new-password"
            className={field}
          />
        </div>
        <div>
          <Label htmlFor="pw2">{t("Repítela")}</Label>
          <input
            id="pw2"
            name="repeat"
            type="password"
            minLength={8}
            required
            autoComplete="new-password"
            className={field}
          />
        </div>
      </div>
      <Feedback state={state} />
      <button className={`${btn.secondary} self-start`} disabled={pending}>
        {pending ? t("Cambiando…") : t("Cambiar contraseña")}
      </button>
    </form>
  );
}
