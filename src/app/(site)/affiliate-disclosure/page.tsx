import type { Metadata } from "next";
import { withSeo } from "@/lib/seo";
import { LegalPage } from "@/components/LegalPage";
import { LEGAL } from "@/content/legal";

const page = LEGAL["affiliate-disclosure"];
export async function generateMetadata(): Promise<Metadata> { return withSeo({ title: page.title, description: page.description, alternates: { canonical: "/affiliate-disclosure" } }); }
export default function Page() { return <LegalPage slug="affiliate-disclosure" />; }
