import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { PHOTO_CREDITS } from "@/lib/demo/photo-credits";
import loginColumns from "@/lib/login-photos.json";
import { getT } from "@/lib/i18n/server";

const LOGIN_CREDITS = loginColumns.flat().map((p) => ({
  src: p.src,
  piece: p.title,
  author: p.author,
  license: p.license,
  page: p.page,
}));

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Créditos de las fotos") };
}

// The example photos are from Wikimedia Commons; their licences ask to name the author.
export default async function CreditosPage() {
  const t = await getT();
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-5 py-10">
      <Link href="/login" className="flex items-center gap-1 self-start text-[17px] text-fg2 hover:text-fg">
        <ChevronLeft className="h-5 w-5" /> {t("Volver")}
      </Link>
      <div>
        <h1 className="font-display text-[34px] font-bold tracking-tight">{t("Créditos de las fotos")}</h1>
        <p className="mt-2 text-[17px] text-fg2">
          {t(
            "Las fotos de la pantalla de entrada y de la demo son de trenes de verdad, sacadas de Wikimedia Commons. Las de la entrada son «imágenes destacadas» de Commons. Gracias a sus autores por compartirlas.",
          )}
        </p>
      </div>
      <h2 className="text-[20px] font-semibold">{t("Pantalla de entrada")}</h2>
      <CreditList credits={LOGIN_CREDITS} />
      <h2 className="text-[20px] font-semibold">{t("Colección de ejemplo")}</h2>
      <CreditList credits={PHOTO_CREDITS} />
    </main>
  );
}

function CreditList({ credits }: { credits: typeof PHOTO_CREDITS }) {
  return (
    <ul className="flex flex-col divide-y divide-ln rounded-xl border border-ln bg-s1">
      {credits.map((c) => (
        <li key={c.src} className="flex items-center gap-4 p-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- static thumbnail */}
          <img src={c.src} alt="" width={96} height={72} className="h-[72px] w-24 flex-none rounded-md object-cover" />
          <div className="min-w-0 text-[17px]">
            <p className="font-semibold">{c.piece}</p>
            <p className="text-fg2">
              {c.author} ·{" "}
              <a href={c.page} target="_blank" rel="noopener noreferrer" className="text-ambtx hover:underline">
                {c.license}
              </a>
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
