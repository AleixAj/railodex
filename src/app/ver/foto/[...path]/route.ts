import type { NextRequest } from "next/server";
import { createAnonClient } from "@/lib/supabase/anon";
import { PHOTO_BUCKET } from "@/lib/photos";

const VALID = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-f-]{36}(_t)?\.webp$/i;

/** Photos for the shared collection. Storage only lets them through while the owner's link is on. */
export async function GET(_request: NextRequest, { params }: RouteContext<"/ver/foto/[...path]">) {
  const path = (await params).path.join("/");
  if (!VALID.test(path)) return new Response("No encontrada", { status: 404 });

  const bucket = createAnonClient().storage.from(PHOTO_BUCKET);
  let { data } = await bucket.download(path);
  if (!data && path.endsWith("_t.webp")) ({ data } = await bucket.download(path.replace(/_t\.webp$/, ".webp")));
  if (!data) return new Response("No encontrada", { status: 404 });

  return new Response(data, {
    headers: {
      "Content-Type": data.type || "image/webp",
      // Short cache: when the link is turned off, the photos should stop showing soon.
      "Cache-Control": "public, max-age=600",
    },
  });
}
