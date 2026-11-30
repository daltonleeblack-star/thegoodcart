// Small, safe markdown subset for CMS content: ## headings, paragraphs, - / 1. lists, > quotes, **bold**, *italic*, [links](/path, https://, mailto:).
// All input is escaped first, so editors (and AI drafts) can't inject HTML.
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function inline(s: string) {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*(?!\s)(.+?)\*/g, "$1<em>$2</em>")
    .replace(/\[([^\]]+)\]\(((?:https?:\/\/|\/|mailto:)[^)\s]*)\)/g, (_m, text, href) => {
      const external = href.startsWith("http");
      return `<a href="${href}"${external ? ' rel="nofollow noopener" target="_blank"' : ""}>${text}</a>`;
    });
}

export function renderMarkdown(md: string) {
  const lines = md.replace(/\r/g, "").split("\n");
  const out: string[] = [];
  let list: "ul" | "ol" | null = null;
  let para: string[] = [];
  const flushPara = () => { if (para.length) { out.push(`<p>${inline(para.join(" "))}</p>`); para = []; } };
  const closeList = () => { if (list) { out.push(`</${list}>`); list = null; } };
  for (const line of lines) {
    const t = line.trim();
    if (!t) { flushPara(); closeList(); continue; }
    let m: RegExpExecArray | null;
    if ((m = /^(#{2,4})\s+(.*)$/.exec(t))) { flushPara(); closeList(); const lvl = m[1].length; out.push(`<h${lvl}>${inline(m[2])}</h${lvl}>`); continue; }
    if ((m = /^>\s?(.*)$/.exec(t))) { flushPara(); closeList(); out.push(`<blockquote>${inline(m[1])}</blockquote>`); continue; }
    if ((m = /^[-*]\s+(.*)$/.exec(t))) { flushPara(); if (list !== "ul") { closeList(); out.push("<ul>"); list = "ul"; } out.push(`<li>${inline(m[1])}</li>`); continue; }
    if ((m = /^\d+\.\s+(.*)$/.exec(t))) { flushPara(); if (list !== "ol") { closeList(); out.push("<ol>"); list = "ol"; } out.push(`<li>${inline(m[1])}</li>`); continue; }
    closeList(); para.push(t);
  }
  flushPara(); closeList();
  return out.join("\n");
}
