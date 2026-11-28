import type { Metadata } from "next";
import { db } from "./db";

/** Applies an admin-defined SEO override (title, description, canonical, noindex) keyed by the page's canonical path. */
export async function withSeo(meta: Metadata): Promise<Metadata> {
  const path = typeof meta.alternates?.canonical === "string" ? meta.alternates.canonical : null;
  if (!path) return meta;
  const o = await db.seoOverride.findUnique({ where: { path } }).catch(() => null);
  if (!o) return meta;
  return {
    ...meta,
    ...(o.title ? { title: o.title } : {}),
    ...(o.description ? { description: o.description } : {}),
    alternates: { ...meta.alternates, canonical: o.canonical || path },
    ...(o.noindex ? { robots: { index: false, follow: true } } : {}),
  };
}
