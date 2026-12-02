"use client";

import { useActionState } from "react";
import { Plus } from "lucide-react";
import { btn, field } from "@/components/ui";
import { createComposition, type FormState } from "./actions";
import { useT } from "@/lib/i18n/client";

export function NewComposition() {
  const t = useT();
  const [state, action, pending] = useActionState<FormState, FormData>(createComposition, {});
  return (
    <form action={action} className="flex flex-col gap-2 sm:flex-row sm:items-start">
      <div className="flex-1">
        <input
          name="name"
          aria-label={t("Nombre de la composición")}
          placeholder={t("Nombre, p. ej. «Talgo III RENFE»")}
          defaultValue={state.name}
          className={field}
          required
          maxLength={120}
        />
        {state.error && <p className="mt-1.5 text-[17px] text-red">{state.error}</p>}
      </div>
      <button className={btn.primary} disabled={pending}>
        <Plus className="h-5 w-5" /> {pending ? t("Creando…") : t("Nueva composición")}
      </button>
    </form>
  );
}
