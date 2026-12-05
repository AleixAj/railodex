"use client";

import { useActionState, useEffect, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { WAREHOUSE_DEFAULT, WAREHOUSE_MAX, type Warehouse } from "@/lib/warehouse";
import { btn, Card, field, Label } from "@/components/ui";
import { saveWarehouse, type WarehouseFormState } from "./actions";

type SizeKey = "racks" | "bays" | "levels";

/**
 * The storeroom's name and size. Used to create it (first visit) and later to change it,
 * with `current` and `onDone`.
 */
export function WarehouseSetup({ current, onDone }: { current?: Warehouse; onDone?: () => void }) {
  const t = useT();
  const [state, action, pending] = useActionState<WarehouseFormState, FormData>(saveWarehouse, {});
  const [size, setSize] = useState({
    racks: current?.racks ?? WAREHOUSE_DEFAULT.racks,
    bays: current?.bays ?? WAREHOUSE_DEFAULT.bays,
    levels: current?.levels ?? WAREHOUSE_DEFAULT.levels,
  });

  useEffect(() => {
    if (state.ok) onDone?.();
  }, [state.ok, onDone]);

  const rows: { key: SizeKey; label: string; hint: string }[] = [
    { key: "racks", label: t("Estanterías"), hint: t("una al lado de otra") },
    { key: "bays", label: t("Módulos por estantería"), hint: t("los huecos a lo largo") },
    { key: "levels", label: t("Baldas por módulo"), hint: t("de abajo arriba") },
  ];
  const total = size.racks * size.bays * size.levels;

  const form = (
    <form action={action} className="flex flex-col gap-5">
      <div>
        <Label htmlFor="wh-name">{t("Nombre")}</Label>
        <input
          id="wh-name"
          name="name"
          defaultValue={current?.name ?? t("Almacén")}
          maxLength={60}
          required
          className={field}
        />
        <p className="mt-1.5 text-[16px] text-fg3">
          {t("Se usa como ubicación, p. ej. «{name} › Estantería A › Módulo 2 › Balda 1».", {
            name: current?.name ?? t("Almacén"),
          })}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {rows.map(({ key, label, hint }) => (
          <div key={key} className="flex flex-col">
            <Label htmlFor={`wh-${key}`}>{label}</Label>
            <div className="mt-auto">
              <Stepper
                id={`wh-${key}`}
                name={key}
                value={size[key]}
                max={WAREHOUSE_MAX[key]}
                onChange={(n) => setSize((s) => ({ ...s, [key]: n }))}
              />
              <p className="mt-1.5 text-[15px] text-fg3">{hint}</p>
            </div>
          </div>
        ))}
      </div>

      <p className="font-mono text-[16px] text-fg2">
        {t("{total} baldas en total", { total })} · A–{String.fromCharCode(64 + size.racks)}
      </p>

      {state.error && (
        <p role="alert" className="text-[17px] text-red">
          {state.error}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button className={btn.primary} disabled={pending}>
          {pending ? t("Guardando…") : current ? t("Guardar cambios") : t("Crear almacén")}
        </button>
        {onDone && (
          <button type="button" className={btn.ghost} onClick={onDone}>
            {t("Cancelar")}
          </button>
        )}
      </div>
    </form>
  );

  if (current) return form;
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="mb-1 text-[20px] font-semibold">{t("Crea tu almacén")}</h2>
      <p className="mb-5 text-fg2">{t("Todas las estanterías son iguales. Podrás cambiar el tamaño más adelante.")}</p>
      {form}
    </Card>
  );
}

function Stepper({
  id,
  name,
  value,
  max,
  onChange,
}: {
  id: string;
  name: string;
  value: number;
  max: number;
  onChange: (n: number) => void;
}) {
  const t = useT();
  const set = (n: number) => onChange(Math.min(max, Math.max(1, Number.isFinite(n) ? n : 1)));
  const round =
    "flex h-12 w-12 flex-none items-center justify-center rounded-xl border border-ln2 bg-s1 text-fg2 press hover:border-fg3 hover:text-fg disabled:opacity-40";
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        className={round}
        onClick={() => set(value - 1)}
        disabled={value <= 1}
        aria-label={t("Menos")}
      >
        <Minus className="h-5 w-5" />
      </button>
      <input
        id={id}
        name={name}
        type="number"
        inputMode="numeric"
        min={1}
        max={max}
        value={value}
        onChange={(e) => set(Number.parseInt(e.target.value, 10))}
        className={`${field} text-center font-mono`}
      />
      <button
        type="button"
        className={round}
        onClick={() => set(value + 1)}
        disabled={value >= max}
        aria-label={t("Más")}
      >
        <Plus className="h-5 w-5" />
      </button>
    </div>
  );
}
