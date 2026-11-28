import { initials } from "@/lib/utils";

/** Shows an uploaded logo when there is one; otherwise a neutral monogram (we never reproduce brand logos without permission). */
export function RetailerLogo({ name, logoUrl, size = "sm" }: { name: string; logoUrl?: string | null; size?: "sm" | "md" | "lg" }) {
  return (
    <span className={`rlogo ${size === "sm" ? "" : size}`} aria-hidden={!logoUrl}>
      {logoUrl ? <img src={logoUrl} alt={`${name} logo`} loading="lazy" /> : initials(name)}
    </span>
  );
}
