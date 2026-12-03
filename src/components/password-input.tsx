"use client";

import { useState, useSyncExternalStore, type InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";
import { field } from "@/components/ui";
import { useT } from "@/lib/i18n/client";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "className" | "autoComplete"> & {
  /**
   * "new": the person is choosing a password (sign-up, new password). Phones and browsers
   * offer, and sometimes quietly fill in, a "strong password" of their own on these fields,
   * and then the person doesn't know their password. So this one is a plain text field
   * drawn with dots: browsers don't see a password field and don't generate one, and what
   * gets saved is exactly what the person typed.
   * "current": signing in. A real password field, so a saved password can be filled in.
   */
  purpose: "new" | "current";
};

const noChanges = () => () => {};

/** A password field, hidden with dots, with an eye button to see what's in it. */
export function PasswordInput({ purpose, ...props }: Props) {
  const t = useT();
  const [shown, setShown] = useState(false);
  // Dots on a text field need -webkit-text-security. Where a browser lacks it, fall back to
  // a real password field (with autofill off) rather than showing the password.
  const dotsWork = useSyncExternalStore(
    noChanges,
    () => CSS.supports("-webkit-text-security", "disc"),
    () => true,
  );

  const isNew = purpose === "new";
  const masked = isNew && dotsWork;
  return (
    <div className="relative">
      <input
        {...props}
        type={shown || masked ? "text" : "password"}
        style={masked && !shown ? ({ WebkitTextSecurity: "disc" } as React.CSSProperties) : undefined}
        autoComplete={isNew ? "off" : "current-password"}
        // Password managers that ignore autocomplete="off" (1Password, LastPass, Bitwarden).
        {...(isNew ? { "data-1p-ignore": "", "data-lpignore": "true", "data-bwignore": "" } : {})}
        // As a text field, stop the phone keyboard from capitalising or "correcting" it.
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        className={`${field} pr-12`}
      />
      <button
        type="button"
        onClick={() => setShown((s) => !s)}
        aria-label={shown ? t("Ocultar contraseña") : t("Mostrar contraseña")}
        aria-pressed={shown}
        className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-fg3 hover:text-fg"
      >
        {shown ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
      </button>
    </div>
  );
}
