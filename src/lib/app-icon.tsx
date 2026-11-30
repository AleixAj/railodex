import { ImageResponse } from "next/og";

const PATHS = [
  "M8 3.1V7a4 4 0 0 0 8 0V3.1",
  "m9 15-1-1",
  "m15 15 1-1",
  "M9 19c-2.8 0-5-2.2-5-5v-4a8 8 0 0 1 16 0v4c0 2.8-2.2 5-5 5Z",
  "m8 19-2 3",
  "m16 19 2 3",
];

/**
 * The app icon: the sidebar's amber square with the train, drawn at any size.
 * `maskable` leaves the wide margin Android needs when it crops icons into circles.
 */
export function appIcon(size: number, maskable = false) {
  const train = Math.round(size * (maskable ? 0.5 : 0.62));
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#e8701a",
        borderRadius: maskable ? 0 : size * 0.22,
      }}
    >
      <svg
        width={train}
        height={train}
        viewBox="0 0 24 24"
        fill="none"
        stroke="#1a1714"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {PATHS.map((d) => (
          <path key={d} d={d} />
        ))}
      </svg>
    </div>,
    { width: size, height: size },
  );
}
