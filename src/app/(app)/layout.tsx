import { cookies } from "next/headers";
import { AppShell } from "@/components/shell/app-shell";
import { requireUser } from "@/lib/supabase/server";
import { pricesShown } from "@/lib/prices";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { supabase, email, name, isDemo } = await requireUser();
  const { count } = await supabase.from("items").select("id", { count: "exact", head: true });
  const theme = (await cookies()).get("theme")?.value === "claro" ? "claro" : "oscuro";
  const showPrices = await pricesShown();

  return (
    <AppShell count={count ?? 0} theme={theme} userLabel={name || email} isDemo={isDemo} showPrices={showPrices}>
      {children}
    </AppShell>
  );
}
