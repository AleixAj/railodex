import { cookies } from "next/headers";
import { PRICES_COOKIE } from "./prices-cookie";

/**
 * Prices, values and spending are hidden unless the person turns them on in Ajustes.
 * Many collectors share the phone or computer with family and would rather the
 * totals didn't jump out. It's a per-device cookie: turning it on in one place
 * doesn't reveal anything on another.
 */
export async function pricesShown() {
  return (await cookies()).get(PRICES_COOKIE)?.value === "si";
}
