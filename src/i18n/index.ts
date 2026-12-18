import { cookies } from "next/headers";
import type { Locale } from "./translate";

export { makeT } from "./translate";
export type { Locale, TFn } from "./translate";

/** Язык для страниц без авторизации (cookie "lang"); для авторизованных — user.language */
export async function getAuthLocale(): Promise<Locale> {
  const c = (await cookies()).get("lang")?.value;
  return c === "kk" ? "kk" : "ru";
}
