import type { Metadata } from "next";
import { withSeo } from "@/lib/seo";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { CategoryView } from "@/components/CategoryView";

type Params = { slug: string; sub: string };
const load = (slug: string, sub: string) => db.category.findFirst({ where: { slug: sub, isActive: true, parent: { slug } }, include: { parent: true, children: { where: { isActive: true } } } });

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug, sub } = await params;
  const c = await load(slug, sub);
  if (!c) return {};
  return withSeo({ title: c.seoTitle ?? `${c.name} Deals & Promo Codes`, description: c.seoDescription ?? c.intro ?? undefined, alternates: { canonical: `/categories/${slug}/${sub}` } });
}

export default async function Page({ params }: { params: Promise<Params> }) {
  const { slug, sub } = await params;
  const c = await load(slug, sub);
  if (!c) notFound();
  return <CategoryView cat={c} />;
}
