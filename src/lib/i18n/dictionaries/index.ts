import type { Locale } from "../config";
import type { Messages } from "../translate";
import ca from "./ca";
import en from "./en";
import fr from "./fr";

export const DICTIONARIES: Record<Locale, Messages> = { ca, es: {}, en, fr };
