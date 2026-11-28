import type { Metadata } from "next";
import { withSeo } from "@/lib/seo";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { CategoryView } from "@/components/CategoryView";

type Params = { slug: string };
const load = (slug: string) => db.category.findFirst({ where: { slug, isActive: true, parentId: null }, include: { parent: true, children: { where: { isActive: true }, orderBy: { sortOrder: "asc" } } } });

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const c = await load((await params).slug);
  if (!c) return {};
  return withSeo({ title: c.seoTitle ?? `${c.name} Deals, Promo Codes & Coupons`, description: c.seoDescription ?? c.intro ?? undefined, alternates: { canonical: `/categories/${c.slug}` } });
}

export default async function Page({ params }: { params: Promise<Params> }) {
  const c = await load((await params).slug);
  if (!c) notFound();
  return <CategoryView cat={c} />;
}
