import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Atkinson_Hyperlegible_Mono, Atkinson_Hyperlegible_Next, Bricolage_Grotesque } from "next/font/google";
import { readTextSize } from "@/lib/text-size";
import "./globals.css";

const atkinson = Atkinson_Hyperlegible_Next({ variable: "--font-atkinson", subsets: ["latin"] });
const atkinsonMono = Atkinson_Hyperlegible_Mono({ variable: "--font-atkinson-mono", subsets: ["latin"] });
const bricolage = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Railodex", template: "%s · Railodex" },
  description: "Cataloga tu colección de modelismo ferroviario: locomotoras, coches y vagones.",
  appleWebApp: { capable: true, title: "Railodex", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#12110f" },
    { media: "(prefers-color-scheme: light)", color: "#f3eee4" },
  ],
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const jar = await cookies();
  const theme = jar.get("theme")?.value === "claro" ? "claro" : "oscuro";
  const text = readTextSize(jar.get("text")?.value);
  return (
    <html
      lang="es"
      data-theme={theme}
      data-text={text}
      className={`${atkinson.variable} ${atkinsonMono.variable} ${bricolage.variable} h-full`}
    >
      <body className="min-h-full">{children}</body>
    </html>
  );
}
