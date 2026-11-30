import type { MetadataRoute } from "next";

// Lets phones install Railodex with its own icon and open it full screen, like an app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Railodex",
    short_name: "Railodex",
    description: "Cataloga tu colección de modelismo ferroviario.",
    lang: "es",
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
      { name: "Añadir pieza", url: "/anadir" },
      { name: "Mi colección", url: "/coleccion" },
    ],
  };
}
