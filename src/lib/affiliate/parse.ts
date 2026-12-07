/** Minimal, dependency-free parsers for the XML / CSV / pipe feeds some networks return. */

const decode = (s: string) =>
  s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&").trim();

/** Returns each <tag>…</tag> block as a flat map of its simple child elements. Repeated children are joined with "|". */
export function xmlItems(xml: string, tag: string): Record<string, string>[] {
  const out: Record<string, string>[] = [];
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "g");
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) {
    const rec: Record<string, string> = {};
    const child = /<([a-zA-Z][\w:-]*)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/g;
    let c: RegExpExecArray | null;
    while ((c = child.exec(m[1]))) {
      const val = decode(c[2].replace(/<[^>]+>/g, (t) => (t.startsWith("<![CDATA[") ? t : " ")));
      rec[c[1]] = rec[c[1]] ? `${rec[c[1]]}|${val}` : val;
    }
    out.push(rec);
  }
  return out;
}

export function xmlAttr(xml: string, tag: string, attr: string): string | null {
  const m = new RegExp(`<${tag}[^>]*\\s${attr}="([^"]*)"`).exec(xml);
  return m ? m[1] : null;
}

/** RFC-4180-ish CSV parser (quotes, escaped quotes, newlines in quotes). */
export function parseCsv(text: string, delimiter = ","): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [], field = "", inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQ) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') inQ = false;
      else field += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === delimiter) { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((f) => f.trim() !== "")) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some((f) => f.trim() !== "")) rows.push(row);
  if (!rows.length) return [];
  const headers = rows[0].map((h) => h.trim());
  return rows.slice(1).map((r) => Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? "").trim()])));
}

export function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const v = value.trim();
  if (!v || /^n\/?a$|^none$|^ongoing$/i.test(v)) return null;
  const d = new Date(v.includes("T") || /\d{4}-\d{2}-\d{2} \d/.test(v) ? v.replace(" ", "T") : v);
  return Number.isNaN(d.getTime()) ? null : d;
}

export const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(String(v).replace(/[^0-9.-]/g, ""));
  return Number.isFinite(n) ? n : null;
};

/** Splits [from, to) into consecutive windows of at most `days` days, for APIs that cap report ranges. */
export function dateWindows(from: Date, to: Date, days: number): [Date, Date][] {
  const out: [Date, Date][] = [];
  let start = from;
  while (start < to) {
    const end = new Date(Math.min(start.getTime() + days * 86_400_000, to.getTime()));
    out.push([start, end]);
    start = end;
  }
  return out;
}
