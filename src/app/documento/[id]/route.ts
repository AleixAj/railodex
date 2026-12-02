import { tr } from "@/lib/i18n/server";
import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { DOC_BUCKET } from "@/lib/documents";
import { isUuid } from "@/lib/ids";

/** Opens a piece's document (PDF or image) in the browser. RLS makes sure it's yours. */
export async function GET(_request: NextRequest, { params }: RouteContext<"/documento/[id]">) {
  const { id } = await params;
  if (!isUuid(id)) return new Response(await tr("No encontrado"), { status: 404 });

  const supabase = await createClient();
  const { data: doc } = await supabase.from("item_documents").select("path, name, mime").eq("id", id).maybeSingle();
  if (!doc) return new Response(await tr("No encontrado"), { status: 404 });

  const { data } = await supabase.storage.from(DOC_BUCKET).download(doc.path);
  if (!data) return new Response(await tr("No encontrado"), { status: 404 });

  // `inline` opens it in a tab; the name is what "Save as" offers.
  const ext = doc.path.split(".").pop();
  const filename = doc.name.toLowerCase().endsWith(`.${ext}`) ? doc.name : `${doc.name}.${ext}`;
  return new Response(data, {
    headers: {
      "Content-Type": doc.mime,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
