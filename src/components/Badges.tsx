import type { Badge } from "@/lib/deals";

export function Badges({ badges }: { badges: Badge[] }) {
  return (
    <div className="badges">
      {badges.map((b) => (
        <span key={b.key} className={`badge badge-${b.tone} ${b.key === "verified" ? "badge-dot" : ""}`}>{b.label}</span>
      ))}
    </div>
  );
}
