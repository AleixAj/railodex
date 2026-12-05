import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createAnonClient } from "@/lib/supabase/anon";
import { KINDS, TRACTIONS, labelOf, type Kind } from "@/lib/catalog";
import { money } from "@/lib/format";
import { thumbPath } from "@/lib/photos";
import { PhotoBox, ScaleBadge, Tag } from "@/components/ui";
import { LanguagePicker } from "@/components/language-picker";
import { getT } from "@/lib/i18n/server";

type SharedItem = {
  id: string;
  kind: Kind;
  traction: string | null;
  system: string | null;
  name: string;
  manufacturer: string;
  catalog_ref: string | null;
  scale: string;
  epoch: string | null;
  railway: string | null;
  road_number: string | null;
  protocol: string | null;
  livery: string | null;
  value: number | null;
  photos: string[];
};
type Shared = { owner: string; show_values: boolean; items: SharedItem[] };

const loadShared = cache(async (token: string) => {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  const { data } = await createAnonClient().rpc("shared_collection", { p_token: token });
  return (data as Shared | null) ?? null;
});

export async function generateMetadata({ params }: PageProps<"/ver/[token]">): Promise<Metadata> {
  const shared = await loadShared((await params).token);
  const t = await getT();
  return {
    title: shared?.owner ? t("Colección de {owner}", { owner: shared.owner }) : t("Colección de trenes"),
    // Private links shouldn't end up in search engines.
    robots: { index: false, follow: false },
  };
}

export default async function SharedCollectionPage({ params }: PageProps<"/ver/[token]">) {
  const shared = await loadShared((await params).token);
  if (!shared) notFound();
  const { items, owner, show_values } = shared;
  const t = await getT();
  const { locale } = t;
  const total = items.reduce((s, i) => s + Number(i.value ?? 0), 0);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-[17px] text-fg3">
            {/* eslint-disable-next-line @next/next/no-img-element -- small static logo */}
            <img src="/logo.webp" alt="" width={24} height={24} className="h-6 w-6" /> Railodex
          </p>
          <h1 className="mt-1 font-display text-[34px] font-bold tracking-tight">
            {owner ? t("La colección de {owner}", { owner }) : t("Colección de trenes")}
          </h1>
          <p className="font-mono text-[16px] text-fg3">
            {t(items.length === 1 ? "{n} artículo" : "{n} artículos", { n: items.length })}
            {show_values && total > 0 ? ` · ${money(total, locale)}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <LanguagePicker />
          <Link href="/login" className="text-[17px] text-ambtx underline-offset-4 hover:underline">
            {t("Cataloga tu colección gratis")}
          </Link>
        </div>
      </header>

      {items.length === 0 ? (
        <p className="rounded-2xl border border-ln bg-s1 px-6 py-12 text-center text-fg2">
          {t("Todavía no hay artículos en esta colección.")}
        </p>
      ) : (
        <div className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((i) => {
            const kind = [t(labelOf(KINDS, i.kind)), i.traction ? t(labelOf(TRACTIONS, i.traction)).toLowerCase() : ""]
              .filter(Boolean)
              .join(" ");
            return (
              <article key={i.id} className="card-surface overflow-hidden rounded-2xl border border-ln bg-s1">
                <div className="aspect-[4/3] overflow-hidden border-b border-ln">
                  <PhotoBox
                    src={i.photos[0] ? `/ver/foto/${thumbPath(i.photos[0])}` : undefined}
                    alt={i.name}
                    kind={i.kind}
                  />
                </div>
                <div className="p-4">
                  <div className="flex items-center gap-1.5">
                    <ScaleBadge scale={i.scale} />
                    {i.epoch && (
                      <Tag>
                        {t("Ép.")} {i.epoch}
                      </Tag>
                    )}
                    {i.system === "digital" && <Tag>{t(i.protocol ?? "Digital")}</Tag>}
                    {show_values && i.value !== null && (
                      <span className="ml-auto font-semibold">{money(i.value, locale)}</span>
                    )}
                  </div>
                  <h2 className="mt-2.5 text-[18px] font-semibold leading-snug">{i.name}</h2>
                  <p className="text-[16px] text-fg2">{[kind, i.railway].filter(Boolean).join(" · ")}</p>
                  <p className="font-mono text-[16px] text-fg3">
                    {[i.manufacturer, i.catalog_ref].filter(Boolean).join(" ")}
                  </p>
                  {i.livery && <p className="mt-1 text-[16px] text-fg3">{i.livery}</p>}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
