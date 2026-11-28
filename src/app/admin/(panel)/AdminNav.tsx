"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const GROUPS: { title: string; items: { href: string; label: string; count?: string; roles?: string[] }[] }[] = [
  { title: "Overview", items: [{ href: "/admin", label: "Dashboard" }, { href: "/admin/alerts", label: "Alerts", count: "alerts" }, { href: "/admin/analytics", label: "Analytics" }] },
  { title: "Catalog", items: [{ href: "/admin/deals", label: "Deals", count: "pending" }, { href: "/admin/retailers", label: "Retailers" }, { href: "/admin/categories", label: "Categories" }, { href: "/admin/feedback", label: "Feedback & submissions", count: "feedback" }] },
  { title: "Content", items: [{ href: "/admin/homepage", label: "Homepage" }, { href: "/admin/content", label: "Guides & articles" }, { href: "/admin/seasonal", label: "Seasonal events" }, { href: "/admin/seo", label: "SEO" }] },
  { title: "Revenue & email", items: [{ href: "/admin/integrations", label: "Integrations" }, { href: "/admin/commissions", label: "Commissions" }, { href: "/admin/newsletter", label: "Newsletter", count: "newsletters" }] },
  { title: "System", items: [{ href: "/admin/automation", label: "Automation" }, { href: "/admin/activity", label: "Activity log" }, { href: "/admin/team", label: "Team", roles: ["OWNER"] }, { href: "/admin/settings", label: "Settings", roles: ["OWNER", "ADMIN"] }] },
];

export function AdminNav({ counts, role }: { counts: Record<string, number>; role: string }) {
  const path = usePathname();
  return (
    <nav aria-label="Admin">
      {GROUPS.map((g) => (
        <div key={g.title}>
          <h6>{g.title}</h6>
          {g.items.filter((i) => !i.roles || i.roles.includes(role)).map((i) => {
            const active = i.href === "/admin" ? path === "/admin" : path.startsWith(i.href);
            const c = i.count ? counts[i.count] : 0;
            return <Link key={i.href} href={i.href} aria-current={active ? "page" : undefined}>{i.label}{c ? <span className="count">{c}</span> : null}</Link>;
          })}
        </div>
      ))}
    </nav>
  );
}
