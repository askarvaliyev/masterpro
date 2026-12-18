import { redirect } from "next/navigation";
import type { ZodType } from "zod";

/** Возврат на страницу с кодом ошибки (?error=...). Текст берётся из словаря errors.* */
export function fail(path: string, code: string): never {
  const sep = path.includes("?") ? "&" : "?";
  redirect(`${path}${sep}error=${code}`);
}

export function ok(path: string): never {
  const sep = path.includes("?") ? "&" : "?";
  redirect(`${path}${sep}ok=1`);
}

export function parseForm<T>(schema: ZodType<T, any, any>, fd: FormData, failPath: string): T {
  const r = schema.safeParse(Object.fromEntries(fd));
  if (!r.success) fail(failPath, "invalid");
  return r.data;
}

export function prismaCode(e: unknown): string | undefined {
  return (e as { code?: string } | null)?.code;
}
