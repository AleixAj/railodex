import type { Metadata } from "next";
import { Trash2 } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { photoSrc } from "@/lib/photos";
import { daysLeft, isMissingFunction, purgeTrash, TRASH_DAYS, type TrashRow } from "@/lib/trash";
import { Card, PhotoBox, ScaleBadge } from "@/components/ui";
import type { Kind } from "@/lib/catalog";
import { getT } from "@/lib/i18n/server";
import { EmptyTrashButton, TrashRowActions } from "./trash-parts";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Papelera") };
}

export default async function PapeleraPage() {
  const { supabase } = await requireUser();
  const t = await getT();

  // Anything past its 30 days goes for good first, so the list only shows what can come back.
  await purgeTrash(supabase, null);
  const { data, error } = await supabase.rpc("my_trash");
  const rows = (data ?? []) as TrashRow[];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[34px] font-bold tracking-tight">{t("Papelera")}</h1>
          <p className="mt-1 max-w-2xl text-fg2">
            {t(
              "Lo que eliminas se queda aquí {days} días, por si te equivocas. Después se borra solo, con sus fotos y documentos.",
              { days: TRASH_DAYS },
            )}
          </p>
        </div>
        {rows.length > 0 && <EmptyTrashButton count={rows.length} />}
      </div>

      {error && !isMissingFunction(error) && (
        <p role="alert" className="rounded-[10px] border border-red/40 bg-red2 px-3 py-2.5 text-red">
          {t("No se ha podido cargar la papelera. Recarga la página.")}
        </p>
      )}

      {rows.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 px-6 py-14 text-center">
          <Trash2 className="h-12 w-12 text-ln2" strokeWidth={1.25} aria-hidden />
          <h2 className="font-display text-2xl font-bold tracking-tight">{t("La papelera está vacía")}</h2>
          <p className="max-w-md text-fg2">{t("Cuando elimines un artículo lo verás aquí y podrás recuperarlo.")}</p>
        </Card>
      ) : (
        <Card className="divide-y divide-ln overflow-hidden">
          {rows.map((r) => {
            const left = daysLeft(r.deleted_at);
            return (
              <div key={r.id} className="flex flex-wrap items-center gap-4 p-3 sm:flex-nowrap">
                <div className="h-16 w-24 flex-none overflow-hidden rounded-lg border border-ln opacity-80">
                  <PhotoBox src={r.photo ? photoSrc(r.photo, "thumb") : undefined} alt={r.name} kind={r.kind as Kind} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{r.name}</p>
                  <p className="flex flex-wrap items-center gap-2 text-[16px] text-fg3">
                    <ScaleBadge scale={r.scale} />
                    <span className="font-mono">{[r.manufacturer, r.catalog_ref].filter(Boolean).join(" ")}</span>
                  </p>
                  <p className={`mt-0.5 text-[16px] ${left <= 3 ? "text-red" : "text-fg2"}`}>
                    {left === 0
                      ? t("Se borra hoy")
                      : left === 1
                        ? t("Se borra mañana")
                        : t("Se borra en {n} días", { n: left })}
                  </p>
                </div>
                <TrashRowActions itemId={r.id} name={r.name} />
              </div>
            );
          })}
        </Card>
      )}
    </div>
  );
}
