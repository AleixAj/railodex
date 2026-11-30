export type TextSize = "pequena" | "normal" | "grande" | "muy-grande";

/** Reads the "text" cookie set by the size picker in Ajustes. */
export function readTextSize(value: string | undefined): TextSize {
  return value === "pequena" || value === "grande" || value === "muy-grande" ? value : "normal";
}
