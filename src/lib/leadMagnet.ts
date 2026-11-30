/** The current signup freebie. Prompts promote it until it ends, then fall back to The Weekly Cart. */
export const LEAD_MAGNET = {
  title: "Last-Minute Gifts Under $50",
  href: "/free/last-minute-gifts",
  listHref: "/free/last-minute-gifts/list",
  source: "lead:gifts-under-50",
  maxPrice: 50,
  endsAt: new Date("2026-12-23T06:00:00Z"), // midnight Central, Dec 23
};

export function leadMagnetActive(now = new Date()) {
  return now < LEAD_MAGNET.endsAt;
}
