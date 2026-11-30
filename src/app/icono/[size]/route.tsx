import { appIcon } from "@/lib/app-icon";

// /icono/192, /icono/512 and /icono/512-maskable, listed in the manifest.
const SIZES: Record<string, [number, boolean]> = {
  "192": [192, false],
  "512": [512, false],
  "512-maskable": [512, true],
};

export function generateStaticParams() {
  return Object.keys(SIZES).map((size) => ({ size }));
}

export async function GET(_request: Request, { params }: RouteContext<"/icono/[size]">) {
  const entry = SIZES[(await params).size];
  if (!entry) return new Response("No encontrado", { status: 404 });
  return appIcon(...entry);
}
