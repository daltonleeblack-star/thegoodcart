import Anthropic from "@anthropic-ai/sdk";
import { db } from "@/lib/db";
import { activeDealWhere } from "@/lib/deals";

export const aiConfigured = () => !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);

const SYSTEM = `You write shopping guides for The Good Cart, a savings site. Voice: warm, clear, practical, like a well-read friend. No hype, no exclamation marks, no invented facts.
Rules that must never be broken:
- Never invent promo codes, prices, discounts, product specs, dates or retailer policies. Only mention offers from the LIVE OFFERS list you are given, described exactly as listed.
- If there are no live offers, write general, evergreen buying advice instead.
- Don't claim anything was tested or verified.
- Output Markdown: an H1 title on the first line, a one-sentence summary on the second line starting with "Summary:", then the body using ## headings, short paragraphs and bullet lists. 600-900 words.`;

/** Produces a draft for human review. Drafts are always saved IN_REVIEW and marked aiGenerated. */
export async function generateArticleDraft(input: { topic: string; categoryId?: string | null; notes?: string | null }) {
  if (!aiConfigured()) throw new Error("Add ANTHROPIC_API_KEY to the environment to use AI drafts.");
  const deals = await db.deal.findMany({
    where: { AND: [activeDealWhere(), input.categoryId ? { categoryId: input.categoryId } : {}] },
    orderBy: { score: "desc" }, take: 8, include: { retailer: { select: { name: true } } },
  });
  const offers = deals.length
    ? deals.map((d) => `- ${d.retailer.name}: ${d.title}${d.endsAt ? ` (ends ${d.endsAt.toISOString().slice(0, 10)})` : ""}${d.isDemo ? " [DEMO DATA, do not present as real]" : ""}`).join("\n")
    : "(none)";
  const client = new Anthropic();
  const response = await client.beta.messages.create({
    model: process.env.ANTHROPIC_MODEL || "claude-opus-5-5",
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium" },
    system: SYSTEM,
    messages: [{ role: "user", content: `Topic: ${input.topic}\n${input.notes ? `Editor notes: ${input.notes}\n` : ""}\nLIVE OFFERS:\n${offers}` }],
  });
  if (response.stop_reason === "refusal") throw new Error("The model declined this topic. Try rephrasing it.");
  const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n").trim();
  if (!text) throw new Error("The model returned an empty draft.");
  const lines = text.split("\n");
  const title = (lines[0] ?? input.topic).replace(/^#\s*/, "").trim() || input.topic;
  const summaryLine = lines.find((l) => l.startsWith("Summary:"));
  const body = lines.slice(1).filter((l) => l !== summaryLine).join("\n").trim();
  return { title, excerpt: summaryLine?.replace("Summary:", "").trim() ?? null, body };
}
