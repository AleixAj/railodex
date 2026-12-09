"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RotateCcw, Trash2, X } from "lucide-react";
import { btn } from "@/components/ui";
import { useT } from "@/lib/i18n/client";
import { emptyTrash, eraseForGood, restoreItem } from "./actions";

export function TrashRowActions({ itemId, name }: { itemId: string; name: string }) {
  const t = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <div className="flex w-full flex-col items-stretch gap-1 sm:w-auto sm:items-end">
      <div className="flex gap-2">
        <button
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await restoreItem(itemId);
              if (res.error) setError(res.error);
              else router.push(`/coleccion/${itemId}`);
            })
          }
          className={`${btn.primary} flex-1 sm:flex-none`}
        >
          <RotateCcw className="h-5 w-5" /> {t("Recuperar")}
        </button>
        <button
          disabled={pending}
          onClick={() => {
            if (!confirm(t("¿Borrar «{name}» para siempre? Esto no se puede deshacer.", { name }))) return;
            start(async () => {
              const res = await eraseForGood(itemId);
              if (res.error) setError(res.error);
            });
          }}
          className={btn.danger}
          aria-label={t("Borrar «{name}» para siempre", { name })}
          title={t("Borrar para siempre")}
        >
          <Trash2 className="h-5 w-5" />
        </button>
      </div>
      {error && (
        <p role="alert" className="text-[16px] text-red">
          {error}
        </p>
      )}
    </div>
  );
}

export function EmptyTrashButton({ count }: { count: number }) {
  const t = useT();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <div className="flex flex-col items-end gap-1">
      <button
        disabled={pending}
        onClick={() => {
          const q =
            count === 1
              ? t("¿Vaciar la papelera? El artículo se borrará para siempre.")
              : t("¿Vaciar la papelera? Los {n} artículos se borrarán para siempre.", { n: count });
          if (!confirm(q)) return;
          start(async () => {
            const res = await emptyTrash();
            if (res.error) setError(res.error);
          });
        }}
        className={btn.danger}
      >
        <Trash2 className="h-5 w-5" /> {pending ? t("Vaciando…") : t("Vaciar la papelera")}
      </button>
      {error && (
        <p role="alert" className="text-[16px] text-red">
          {error}
        </p>
      )}
    </div>
  );
}

/** Shown on Colección right after a piece goes to the bin, with a one-tap undo. */
export function DeletedNotice({ itemId }: { itemId: string }) {
  const t = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;
  return (
    <div
      role="status"
      className="appear flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-ln2 bg-s1 px-4 py-3"
    >
      <Trash2 className="h-5 w-5 flex-none text-fg3" aria-hidden />
      <p className="flex-1">
        {t("Lo has llevado a la papelera.")}{" "}
        <Link href="/papelera" className="text-ambtx underline-offset-4 hover:underline">
          {t("Ver la papelera")}
        </Link>
      </p>
      {error && <p className="w-full text-red">{error}</p>}
      <button
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await restoreItem(itemId);
            if (res.error) setError(res.error);
            else router.push(`/coleccion/${itemId}`);
          })
        }
        className={btn.secondary}
      >
        <RotateCcw className="h-5 w-5" /> {pending ? t("Recuperando…") : t("Deshacer")}
      </button>
      <button
        onClick={() => setHidden(true)}
        aria-label={t("Cerrar")}
        className="flex h-11 w-11 items-center justify-center rounded-lg text-fg3 hover:bg-s2 hover:text-fg"
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}
