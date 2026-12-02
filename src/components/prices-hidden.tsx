import Link from "next/link";
import { EyeOff } from "lucide-react";
import { Card, btn } from "@/components/ui";
import { getT } from "@/lib/i18n/server";

/** Stands in for a whole screen that is only about money while prices are hidden. */
export async function PricesHidden({ title }: { title: string }) {
  const t = await getT();
  return (
    <div className="flex flex-col gap-5">
      <h1 className="font-display text-[34px] font-bold tracking-tight">{title}</h1>
      <Card className="flex flex-col items-center gap-3 px-6 py-12 text-center">
        <EyeOff className="h-10 w-10 text-ln2" strokeWidth={1.25} />
        <p className="max-w-md text-fg2">{t("Los precios están ocultos. Si quieres verlos, actívalos en Ajustes.")}</p>
        <Link href="/ajustes#precios" className={btn.secondary}>
          {t("Ir a Ajustes")}
        </Link>
      </Card>
    </div>
  );
}
