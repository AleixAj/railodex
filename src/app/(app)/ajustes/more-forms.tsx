"use client";

import { useActionState, useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { Check, Copy, Download, Link2, Link2Off, RefreshCw, Share, Smartphone, Trash2 } from "lucide-react";
import { btn, field, Label } from "@/components/ui";
import { createShare, deleteAccount, deleteShare, setReminders, setShareValues, type SettingsState } from "./actions";
import { useT } from "@/lib/i18n/client";
import { useRouter } from "next/navigation";
import { usePricesShown } from "@/components/prices-context";
import { PRICES_COOKIE } from "@/lib/prices-cookie";

/** A big on/off switch with its label, for settings that apply straight away. */
function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  const t = useT();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="press flex min-h-12 items-center gap-3 text-left text-[17px] disabled:opacity-50"
    >
      <span
        className={`relative h-8 w-14 flex-none rounded-full border-2 transition-colors duration-200 ${
          checked ? "border-amb bg-amb" : "border-ln2 bg-s2"
        }`}
      >
        <span
          className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform duration-200 ${
            checked ? "translate-x-[26px]" : "translate-x-0.5"
          }`}
        />
      </span>
      {t(label)}
    </button>
  );
}

// ─── Share link ──────────────────────────────────────────────

export function ShareSettings({ url, showValues }: { url: string | null; showValues: boolean }) {
  const t = useT();
  const showPrices = usePricesShown();
  const [pending, start] = useTransition();
  const [copied, setCopied] = useState(false);

  if (!url) {
    return (
      <button disabled={pending} onClick={() => start(() => createShare())} className={`${btn.primary} self-start`}>
        <Link2 className="h-5 w-5" /> {pending ? t("Creando…") : t("Crear enlace")}
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div>
        <Label htmlFor="share-url">{t("Tu enlace")}</Label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id="share-url"
            readOnly
            value={url}
            onFocus={(e) => e.target.select()}
            className={`${field} font-mono`}
          />
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url);
                setCopied(true);
                setTimeout(() => setCopied(false), 2500);
              } catch {
                // No clipboard (plain http, or permission refused): select it so they can copy by hand.
                const input = document.getElementById("share-url") as HTMLInputElement | null;
                input?.focus();
                input?.select();
              }
            }}
            className={`${btn.primary} flex-none`}
          >
            {copied ? <Check className="h-5 w-5" /> : <Copy className="h-5 w-5" />}
            {copied ? t("Copiado") : t("Copiar")}
          </button>
        </div>
      </div>
      {/* With prices hidden it isn't offered, unless it's already on and needs turning off. */}
      {(showPrices || showValues) && (
        <Switch
          checked={showValues}
          disabled={pending}
          onChange={(v) => start(() => setShareValues(v))}
          label={t("Enseñar lo que vale cada artículo")}
        />
      )}
      <div className="flex flex-wrap gap-2">
        <a href={url} target="_blank" rel="noopener" className={btn.secondary}>
          {t("Ver cómo queda")}
        </a>
        <button
          disabled={pending}
          onClick={() => {
            if (confirm(t("El enlace actual dejará de funcionar. ¿Crear uno nuevo?"))) start(() => createShare());
          }}
          className={btn.ghost}
        >
          <RefreshCw className="h-5 w-5" /> {t("Cambiar el enlace")}
        </button>
        <button disabled={pending} onClick={() => start(() => deleteShare())} className={btn.ghost}>
          <Link2Off className="h-5 w-5" /> {t("Dejar de compartir")}
        </button>
      </div>
    </div>
  );
}

// ─── Prices ──────────────────────────────────────────────────

/** Turns prices, values and spending on or off on this device. Off unless chosen. */
export function PricesSwitch({ on }: { on: boolean }) {
  const t = useT();
  const router = useRouter();
  const [checked, setChecked] = useState(on);
  const [pending, start] = useTransition();
  return (
    <Switch
      checked={checked}
      disabled={pending}
      onChange={(v) => {
        setChecked(v);
        document.cookie = v
          ? `${PRICES_COOKIE}=si; path=/; max-age=31536000; samesite=lax`
          : `${PRICES_COOKIE}=; path=/; max-age=0; samesite=lax`;
        // The pages read the cookie on the server, so ask them again.
        start(() => router.refresh());
      }}
      label={t("Mostrar precios y gastos")}
    />
  );
}

// ─── Email reminders ─────────────────────────────────────────

export function RemindersSwitch({ on, available }: { on: boolean; available: boolean }) {
  const t = useT();
  const [pending, start] = useTransition();
  return (
    <Switch
      checked={on}
      disabled={pending || !available}
      onChange={(v) => start(() => setReminders(v))}
      label={t("Mandarme un resumen por email cuando haya algo")}
    />
  );
}

// ─── Install on the phone ────────────────────────────────────

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
type Platform = "installed" | "ios" | "other" | "unknown";

const noSubscribe = () => () => {};
function detectPlatform(): Platform {
  if (window.matchMedia("(display-mode: standalone)").matches) return "installed";
  if (/iPhone|iPad|iPod/.test(navigator.userAgent)) return "ios";
  return "other";
}

export function InstallApp() {
  const t = useT();
  const platform = useSyncExternalStore(noSubscribe, detectPlatform, () => "unknown" as Platform);
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    // Chrome and Edge hand this over when the app can be installed; we keep it for the button.
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPrompt);
    };
    const onInstalled = () => setDone(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (platform === "installed" || done) {
    return (
      <p className="flex items-center gap-2 text-[17px] text-grn">
        <Check className="h-5 w-5" /> {t("Ya la tienes instalada en este dispositivo.")}
      </p>
    );
  }
  if (prompt) {
    return (
      <button
        onClick={async () => {
          await prompt.prompt();
          const { outcome } = await prompt.userChoice;
          if (outcome === "accepted") setDone(true);
          setPrompt(null);
        }}
        className={`${btn.primary} self-start`}
      >
        <Download className="h-5 w-5" /> {t("Instalar Railodex")}
      </button>
    );
  }
  if (platform === "ios") {
    return (
      <ol className="flex list-decimal flex-col gap-1.5 pl-6 text-[17px] text-fg2">
        <li>{t("Abre esta página en Safari.")}</li>
        <li>
          {t("Pulsa el botón de compartir")}{" "}
          <Share className="inline h-5 w-5 align-text-bottom" aria-label={t("Compartir")} />
          {t(", abajo en el centro.")}
        </li>
        <li>{t("Elige «Añadir a pantalla de inicio» y luego «Añadir».")}</li>
      </ol>
    );
  }
  return (
    <div className="flex flex-col gap-1.5 text-[17px] text-fg2">
      <p className="flex items-center gap-2">
        <Smartphone className="h-5 w-5 flex-none" /> {t("En el móvil, abre Railodex en Chrome o Safari:")}
      </p>
      <ul className="flex list-disc flex-col gap-1 pl-7">
        <li>
          <strong className="text-fg">{t("{os}:", { os: "Android" })}</strong>{" "}
          {t("menú ⋮ arriba a la derecha → «Añadir a pantalla de inicio» o «Instalar aplicación».")}
        </li>
        <li>
          <strong className="text-fg">{t("{os}:", { os: "iPhone" })}</strong>{" "}
          {t("botón de compartir → «Añadir a pantalla de inicio».")}
        </li>
      </ul>
    </div>
  );
}

// ─── Delete the account ──────────────────────────────────────

export function DeleteAccountForm() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<SettingsState, FormData>(deleteAccount, {});
  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className={`${btn.danger} self-start`}>
        <Trash2 className="h-5 w-5" /> {t("Borrar mi cuenta")}
      </button>
    );
  }
  return (
    <form action={action} className="appear flex flex-col gap-3 rounded-xl border border-red/40 bg-red2 p-4">
      <p className="text-[17px]">
        {t(
          "Se borrarán para siempre todos tus artículos, fotos, documentos, composiciones y deseos, y tu cuenta. No se puede deshacer. Si quieres guardar una copia, descarga antes el CSV o la copia de seguridad.",
        )}
      </p>
      <div>
        <Label htmlFor="confirm-delete">{t("Para confirmar, escribe {word}", { word: t("BORRAR") })}</Label>
        <input id="confirm-delete" name="confirm" autoComplete="off" className={field} />
      </div>
      {state.error && (
        <p role="alert" className="text-red">
          {state.error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setOpen(false)} className={btn.secondary}>
          {t("Cancelar")}
        </button>
        <button disabled={pending} className={btn.danger}>
          {pending ? t("Borrando…") : t("Borrar todo para siempre")}
        </button>
      </div>
    </form>
  );
}
