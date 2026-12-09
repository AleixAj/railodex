"use client";

import { useEffect, useSyncExternalStore } from "react";
import { WifiOff } from "lucide-react";
import { useT } from "@/lib/i18n/client";

// Offline support: registers public/sw.js, which keeps a copy of the pages and photos
// already seen, and tells the user when there's no connection.

const PAGE_CACHES = ["railodex-pages", "railodex-photos"];

/** Main pages saved in the background after login, so they open offline straight away. */
const WARM = ["/", "/coleccion", "/composiciones", "/deseos", "/mantenimiento", "/ubicaciones", "/digital"];

/** Forgets the saved pages and photos (they hold a private collection). Called on logout. */
export function clearOfflineCopies() {
  navigator.serviceWorker?.controller?.postMessage({ type: "clear" });
  if ("caches" in window) for (const name of PAGE_CACHES) void caches.delete(name);
}

const subscribe = (onChange: () => void) => {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
};

export function OfflineSupport() {
  const t = useT();
  const offline = useSyncExternalStore(
    subscribe,
    () => !navigator.onLine,
    () => false,
  );

  useEffect(() => {
    // Only the real build: in development the saved copies would hide every change.
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then(async () => {
        if (sessionStorage.getItem("rx-warm")) return;
        sessionStorage.setItem("rx-warm", "1");
        const ready = await navigator.serviceWorker.ready;
        ready.active?.postMessage({ type: "warm", urls: WARM });
      })
      .catch(() => undefined);
  }, []);

  if (!offline) return null;
  return (
    <div
      role="status"
      className="mb-5 flex items-start gap-3 rounded-xl border border-ln2 bg-s2 px-4 py-3 text-[17px] print:hidden"
    >
      <WifiOff className="mt-0.5 h-5 w-5 flex-none text-ambtx" aria-hidden />
      <p>
        <strong>{t("Sin conexión.")}</strong>{" "}
        {t("Ves lo último que se guardó en este aparato. Para guardar cambios hace falta volver a tener internet.")}
      </p>
    </div>
  );
}

/** On the login page: whoever used this device before has logged out, so drop their copies. */
export function ClearOfflineCopies() {
  useEffect(() => clearOfflineCopies(), []);
  return null;
}
