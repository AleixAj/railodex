"use client";

// Last line of defence: shown when even the root layout fails (or the login page, which sits
// outside the app shell). It replaces the whole document, so it can't use the app's styles.
// It can't reach the dictionaries either, so its three texts live here.
const TEXTS = {
  ca: [
    "Alguna cosa ha fallat",
    "No s'ha pogut carregar Railodex. Sol ser un problema de connexió passatger.",
    "Torna-ho a provar",
  ],
  es: ["Algo ha fallado", "No se ha podido cargar Railodex. Suele ser un problema de conexión pasajero.", "Reintentar"],
  en: ["Something went wrong", "Railodex couldn't load. It's usually a brief connection problem.", "Try again"],
  fr: [
    "Un problème est survenu",
    "Railodex n'a pas pu se charger. C'est souvent un problème de connexion passager.",
    "Réessayer",
  ],
};

function cookieLang(): keyof typeof TEXTS {
  if (typeof document === "undefined") return "es";
  const v = /(?:^|; )lang=(\w+)/.exec(document.cookie)?.[1];
  return v === "ca" || v === "en" || v === "fr" ? v : "es";
}

export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  const lang = cookieLang();
  const [title, body, again] = TEXTS[lang];
  return (
    <html lang={lang}>
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
          background: "#12110f",
          color: "#f2ede6",
          fontFamily: "system-ui, sans-serif",
          padding: 16,
          textAlign: "center",
        }}
      >
        <main style={{ maxWidth: 420 }}>
          <h1 style={{ fontSize: 26, margin: "0 0 8px" }}>{title}</h1>
          <p style={{ color: "#bdb5aa", margin: "0 0 20px" }}>{body}</p>
          <button
            onClick={() => retry()}
            style={{
              height: 44,
              padding: "0 20px",
              border: 0,
              borderRadius: 10,
              background: "#e8892c",
              color: "#1a1714",
              fontSize: 16,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            {again}
          </button>
        </main>
      </body>
    </html>
  );
}
