import { createLucideIcon } from "lucide-react";

// Lucide has no passenger coach (the closest was an armchair), so it's drawn here on
// Lucide's 24px grid with the same 2px round strokes to sit next to the other icons.

/** Passenger coach, side view: a long body with a row of windows on two bogies. */
export const PassengerCoach = createLucideIcon("passenger-coach", [
  ["path", { d: "M4 16h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2Z", key: "body" }],
  ["path", { d: "M6 9h2", key: "w1" }],
  ["path", { d: "M11 9h2", key: "w2" }],
  ["path", { d: "M16 9h2", key: "w3" }],
  ["circle", { cx: "7", cy: "19", r: "1.5", key: "b1" }],
  ["circle", { cx: "17", cy: "19", r: "1.5", key: "b2" }],
]);
