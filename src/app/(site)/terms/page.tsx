import type { Metadata } from "next";
import { withSeo } from "@/lib/seo";
import { LegalPage } from "@/components/LegalPage";
import { LEGAL } from "@/content/legal";

const page = LEGAL["terms"];
export async function generateMetadata(): Promise<Metadata> { return withSeo({ title: page.title, description: page.description, alternates: { canonical: "/terms" } }); }
export default function Page() { return <LegalPage slug="terms" />; }
