import type { MetadataRoute } from "next";
import { getT } from "@/lib/i18n/server";

// Lets phones install Railodex with its own icon and open it full screen, like an app.
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const t = await getT();
  return {
    name: "Railodex",
    short_name: "Railodex",
    description: t("Cataloga tu colección de modelismo ferroviario."),
    lang: t.locale,
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#12110f",
    theme_color: "#12110f",
    icons: [
      { src: "/icono/192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icono/512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icono/512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: t("Añadir artículo"), url: "/anadir" },
      { name: t("Mi colección"), url: "/coleccion" },
    ],
  };
}
