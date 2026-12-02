"use client";

import { Printer } from "lucide-react";
import { btn } from "@/components/ui";
import { useT } from "@/lib/i18n/client";

export function PrintButton({ label = "Imprimir" }: { label?: string }) {
  const t = useT();
  return (
    <button onClick={() => window.print()} className={btn.primary}>
      <Printer className="h-5 w-5" /> {t(label)}
    </button>
  );
}
