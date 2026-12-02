import Link from "next/link";
import columns from "@/lib/login-photos.json";
import { getT } from "@/lib/i18n/server";

// Featured train photos from Wikimedia Commons, in three columns that drift slowly in
// opposite directions. Each column is drawn three times so the loop has no seam, even on tall screens.
export function LoginMosaic() {
  return (
    <div className="absolute inset-0 overflow-hidden" aria-hidden>
      <div className="grid h-full grid-cols-3 items-start gap-3 px-3">
        {columns.map((column, i) => (
          <div key={i} className={`mosaic-column flex flex-col gap-3 ${i % 2 ? "mosaic-down" : ""}`}>
            {[...column, ...column, ...column].map((photo, n) => (
              // eslint-disable-next-line @next/next/no-img-element -- static decorative photo
              <img
                key={n}
                src={photo.src}
                alt=""
                width={photo.width}
                height={photo.height}
                decoding="async"
                fetchPriority={n < 2 ? "high" : "low"}
                className="h-auto w-full rounded-xl"
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/** The credit line the photos' licences ask for. */
export async function MosaicCredit() {
  const t = await getT();
  return (
    <Link href="/creditos" className="text-[15px] text-fg3 underline-offset-4 hover:text-fg2 hover:underline">
      {t("Fotos: Wikimedia Commons · autores y licencias")}
    </Link>
  );
}
