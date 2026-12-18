import ru from "./messages/ru.json";
import kk from "./messages/kk.json";

export type Locale = "ru" | "kk";
export type TFn = (key: string, vars?: Record<string, string | number>) => string;

const dicts: Record<Locale, unknown> = { ru, kk };

function lookup(obj: unknown, path: string): string | undefined {
  let cur: unknown = obj;
  for (const k of path.split(".")) {
    if (cur && typeof cur === "object" && k in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[k];
    } else return undefined;
  }
  return typeof cur === "string" ? cur : undefined;
}

export function makeT(locale: Locale): TFn {
  return (key, vars) => {
    let s = lookup(dicts[locale], key) ?? lookup(dicts.ru, key) ?? key;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
    return s;
  };
}
