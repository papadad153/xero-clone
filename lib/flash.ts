import { redirect } from "next/navigation";

export function back(path: string, kind: "error" | "ok", msg: string): never {
  const sep = path.includes("?") ? "&" : "?";
  redirect(`${path}${sep}${kind}=${encodeURIComponent(msg)}`);
}

export type SP = Promise<Record<string, string | string[] | undefined>>;
export async function readFlash(sp: SP) {
  const s = await sp;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  return { error: one(s.error), ok: one(s.ok), all: s, get: (k: string) => one(s[k]) };
}
