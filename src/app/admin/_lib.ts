import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export const str = (fd: FormData, k: string) => { const v = fd.get(k); return typeof v === "string" && v.trim() !== "" ? v.trim() : null; };
export const num = (fd: FormData, k: string) => { const v = str(fd, k); if (v === null) return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
export const bool = (fd: FormData, k: string) => fd.get(k) === "on" || fd.get(k) === "true";
export const date = (fd: FormData, k: string) => { const v = str(fd, k); if (!v) return null; const d = new Date(v); return Number.isNaN(d.getTime()) ? null : d; };
export const toInput = (d: Date | null | undefined) => (d ? new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : "");
export function refresh(...paths: string[]) { for (const p of ["/", ...paths]) revalidatePath(p, "layout"); }
/** Send the editor back with a readable message (thrown errors are redacted in production). */
export function fail(path: string, message: string): never { redirect(`${path}${path.includes("?") ? "&" : "?"}error=${encodeURIComponent(message)}`); }
