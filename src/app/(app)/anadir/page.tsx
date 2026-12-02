import type { Metadata } from "next";
import { requireUser } from "@/lib/supabase/server";
import { isUuid } from "@/lib/ids";
import type { Item } from "@/lib/types";
import { AddPiece } from "./add-paths";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Añadir artículo") };
}

export default async function AnadirPage({ searchParams }: PageProps<"/anadir">) {
  const sp = await searchParams;
  const duplicar = isUuid(sp.duplicar) ? sp.duplicar : null;
  const { supabase, userId } = await requireUser();

  const [{ data: addr }, { data: source }] = await Promise.all([
    supabase.from("items").select("id, name, dcc_address").not("dcc_address", "is", null).neq("status", "vendida"),
    duplicar ? supabase.from("items").select("*").eq("id", duplicar).maybeSingle() : Promise.resolve({ data: null }),
  ]);

  // When duplicating, copy everything except what identifies that particular unit.
  let initial: Partial<Item> | undefined;
  if (source) {
    const s = source as Item;
    initial = {
      ...s,
      id: undefined,
      name: "",
      road_number: null,
      dcc_address: null,
      details: { ...s.details, ean: undefined },
    };
  }

  return (
    <div className="flex flex-col gap-5">
      <AddPiece
        aiReady={Boolean(process.env.GEMINI_API_KEY)}
        initial={initial}
        formKey={duplicar ?? "nueva"}
        wizard={{
          userId,
          addresses: (addr ?? []).map((a) => ({ id: a.id, name: a.name, address: a.dcc_address as number })),
        }}
      />
    </div>
  );
}
