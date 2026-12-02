import type { Metadata } from "next";
import Link from "next/link";
import { Cpu, TriangleAlert } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import type { Item } from "@/lib/types";
import { Card, ScaleBadge, Tag } from "@/components/ui";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Digital") };
}

export default async function DigitalPage() {
  const { supabase } = await requireUser();
  const t = await getT();
  const { data } = await supabase
    .from("items")
    .select("id, name, kind, scale, manufacturer, catalog_ref, system, dcc_address, status, details")
    .in("kind", ["locomotora", "automotor"])
    .neq("status", "vendida")
    .order("dcc_address", { ascending: true, nullsFirst: false });
  const tractors = (data ?? []) as Item[];

  const digital = tractors.filter((loco) => loco.system === "digital");
  const ready = tractors.filter((loco) => loco.system === "analogico" && loco.details?.digitalReady);
  const noAddress = digital.filter((loco) => loco.dcc_address === null);

  const count = new Map<number, number>();
  digital.forEach(
    (loco) => loco.dcc_address !== null && count.set(loco.dcc_address, (count.get(loco.dcc_address) ?? 0) + 1),
  );
  const duplicated = new Set([...count.entries()].filter(([, n]) => n > 1).map(([a]) => a));

  const decoders = new Map<string, number>();
  digital.forEach((loco) => {
    const d = loco.details?.decoder?.trim() || t("Sin indicar");
    decoders.set(d, (decoders.get(d) ?? 0) + 1);
  });

  const th = "whitespace-nowrap px-3 py-3 text-left text-[16px] font-semibold text-fg2";
  const td = "whitespace-nowrap px-3 py-2.5";

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-[34px] font-bold tracking-tight">{t("Digital")}</h1>
        <p className="mt-1 text-fg2">
          {t("Direcciones y decoders de tus locomotoras, para no repetir dirección al programarlas.")}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Mini label={t("Digitales")} value={String(digital.length)} />
        <Mini label={t("Direcciones repetidas")} value={String(duplicated.size)} alert={duplicated.size > 0} />
        <Mini label={t("Digitales sin dirección")} value={String(noAddress.length)} />
        <Mini label={t("Analógicas preparadas")} value={String(ready.length)} />
      </div>

      {duplicated.size > 0 && (
        <p role="alert" className="flex items-start gap-2 rounded-lg border border-red/40 bg-red2 p-3 text-red">
          <TriangleAlert className="mt-0.5 h-5 w-5 flex-none" />
          {t(
            "Direcciones usadas por más de una locomotora: {list}. Si van a circular a la vez, cámbiale la dirección a una.",
            { list: [...duplicated].join(", ") },
          )}
        </p>
      )}

      {digital.length === 0 ? (
        <Card className="flex flex-col items-center gap-2 px-6 py-12 text-center">
          <Cpu className="h-10 w-10 text-ln2" strokeWidth={1.25} />
          <p className="text-fg2">{t("Ninguna locomotora marcada como digital todavía.")}</p>
        </Card>
      ) : (
        <div className="grid gap-3 xl:grid-cols-[2fr_1fr]">
          <Card className="overflow-x-auto">
            <table className="w-full text-[17px]">
              <thead className="border-b border-ln">
                <tr>
                  <th className={th}>{t("Dirección")}</th>
                  <th className={th}>{t("Locomotora")}</th>
                  <th className={th}>{t("Esc.")}</th>
                  <th className={th}>{t("Protocolo")}</th>
                  <th className={th}>{t("Decoder")}</th>
                  <th className={th}>{t("Sonido")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ln">
                {digital.map((loco) => {
                  const dup = loco.dcc_address !== null && duplicated.has(loco.dcc_address);
                  return (
                    <tr key={loco.id} className={dup ? "bg-red2" : "hover:bg-s2/50"}>
                      <td className={`${td} font-mono text-[19px] ${dup ? "text-red" : "text-ambtx"}`}>
                        {loco.dcc_address ?? "—"}
                      </td>
                      <td className={td}>
                        <Link href={`/coleccion/${loco.id}`} className="font-semibold hover:text-ambtx">
                          {loco.name}
                        </Link>
                        <span className="block font-mono text-[15px] text-fg3">
                          {[loco.manufacturer, loco.catalog_ref].filter(Boolean).join(" ")}
                        </span>
                      </td>
                      <td className={td}>
                        <ScaleBadge scale={loco.scale} />
                      </td>
                      <td className={td}>{loco.details?.protocol ? <Tag>{t(loco.details.protocol)}</Tag> : "—"}</td>
                      <td className={`${td} text-fg2`}>{loco.details?.decoder ?? "—"}</td>
                      <td className={td}>{loco.details?.sound ? t("Sí") : t("No")}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>

          <div className="flex flex-col gap-3">
            <Card className="p-5">
              <h2 className="text-[19px] font-semibold">{t("Decoders instalados")}</h2>
              <ul className="mt-3 flex flex-col gap-2 text-[17px]">
                {[...decoders.entries()]
                  .sort((a, b) => b[1] - a[1])
                  .map(([d, n]) => (
                    <li key={d} className="flex justify-between gap-3">
                      <span>{d}</span>
                      <span className="font-mono">{n}</span>
                    </li>
                  ))}
              </ul>
            </Card>
            {ready.length > 0 && (
              <Card className="p-5">
                <h2 className="text-[19px] font-semibold">{t("Listas para digitalizar")}</h2>
                <ul className="mt-3 flex flex-col gap-2 text-[17px]">
                  {ready.map((loco) => (
                    <li key={loco.id} className="flex justify-between gap-3">
                      <Link href={`/coleccion/${loco.id}`} className="truncate hover:text-ambtx">
                        {loco.name}
                      </Link>
                      <span className="flex-none font-mono text-[15px] text-fg3">
                        {loco.details?.interface ? t(loco.details.interface) : "—"}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Mini({ label, value, alert }: { label: string; value: string; alert?: boolean }) {
  return (
    <Card className="p-4">
      <p className="text-[17px] text-fg2">{label}</p>
      <p className={`mt-1 font-display text-[24px] font-bold ${alert ? "text-red" : ""}`}>{value}</p>
    </Card>
  );
}
