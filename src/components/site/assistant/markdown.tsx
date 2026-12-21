import Link from "next/link";
import type { ReactNode } from "react";

/**
 * A small, safe Markdown renderer for assistant answers: paragraphs, bullet and numbered lists,
 * **bold**, *italic*, `code` and links. It builds React elements (never raw HTML).
 *
 * Every link the assistant gives is clickable:
 * - Markdown links: [text](url), [text](<url>), [text](url "title"), also inside bold or italic.
 * - Bare web addresses (https://…, www.…), <https://…> autolinks, email addresses, and a web
 *   address written as `code`.
 * Only http(s), mailto and same-site links are allowed. Same-site links use client-side
 * navigation; external links open in a new tab.
 */

const LINK = String.raw`\[([^\]\n]+)\]\(\s*(?:<([^>\n]+)>|([^\s()]+(?:\([^\s()]*\)[^\s()]*)*))(?:\s+"[^"\n]*")?\s*\)`;
const URL = String.raw`(?:https?:\/\/|www\.)[^\s<>()[\]]+[^\s<>()[\].,;:!?'"*_]`;
const EMAIL = String.raw`[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}`;
const INLINE = new RegExp(
  [LINK, String.raw`<((?:https?:\/\/|mailto:)[^\s<>]+)>`, String.raw`\*\*(.+?)\*\*`, "`([^`\\n]+)`", String.raw`\*([^*\s][^*]*?)\*`, `(${URL})`, `(${EMAIL})`].join("|"),
  "gi",
);

// Groups: 1 link text, 2 <url>, 3 url, 4 <autolink>, 5 bold, 6 code, 7 italic, 8 bare url, 9 email.

/** Returns a safe href for a link target, or null if it should be shown as plain text. */
export function safeHref(url: string): string | null {
  const href = url.trim().replace(/^www\./i, "https://www.");
  if (/^https?:\/\/[^\s/]/i.test(href)) return href;
  if (/^mailto:[^\s@]+@[^\s@]+$/i.test(href)) return href;
  if (/^[^\s@:/]+@[^\s@]+\.[a-z]{2,}$/i.test(href)) return `mailto:${href}`;
  if (/^[/#]/.test(href) && !href.startsWith("//")) return href;
  return null;
}

function isInternal(href: string): boolean {
  return href.startsWith("/") || href.startsWith("#");
}

type OnLink = (href: string) => void;

function renderLink(href: string, label: ReactNode, onLink: OnLink, key: string): ReactNode {
  if (isInternal(href)) {
    return (
      <Link key={key} href={href} onClick={() => onLink(href)}>
        {label}
      </Link>
    );
  }
  const external = /^https?:/i.test(href);
  return (
    <a key={key} href={href} onClick={() => onLink(href)}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
      {label}
      {external && <span className="visually-hidden"> (opens in a new tab)</span>}
    </a>
  );
}

function inline(text: string, onLink: OnLink, key: string, inLink = false): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let n = 0;
  for (const m of text.matchAll(INLINE)) {
    const index = m.index ?? 0;
    if (index > last) out.push(text.slice(last, index));
    const k = `${key}-${n++}`;
    const [whole, label, angled, target, autolink, bold, code, italic, url, email] = m;
    if (label !== undefined) {
      const href = safeHref(angled ?? target ?? "");
      const content = inline(label, onLink, k, true);
      out.push(href && !inLink ? renderLink(href, content, onLink, k) : <span key={k}>{content}</span>);
    } else if (autolink !== undefined) {
      const href = inLink ? null : safeHref(autolink);
      out.push(href ? renderLink(href, autolink.replace(/^mailto:/i, ""), onLink, k) : autolink);
    } else if (bold !== undefined) {
      out.push(<strong key={k}>{inline(bold, onLink, k, inLink)}</strong>);
    } else if (code !== undefined) {
      const href = inLink || !/^(?:https?:\/\/|www\.)\S+$/i.test(code) ? null : safeHref(code);
      out.push(href ? renderLink(href, <code>{code}</code>, onLink, k) : <code key={k}>{code}</code>);
    } else if (italic !== undefined) {
      out.push(<em key={k}>{inline(italic, onLink, k, inLink)}</em>);
    } else {
      const href = inLink ? null : safeHref(url ?? email ?? "");
      out.push(href ? renderLink(href, whole, onLink, k) : whole);
    }
    last = index + whole.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** While an answer is still streaming, show a half-written link as its text, not raw Markdown. */
function hidePartialLink(text: string): string {
  return text
    .replace(/\[([^\]\n]*)\]\([^)\n]*$/, "$1")
    .replace(/\[([^\]\n]*)\]?$/, "$1");
}

export function Markdown({ text, onLink, streaming = false }: { text: string; onLink: OnLink; streaming?: boolean }) {
  const source = streaming ? hidePartialLink(text) : text;
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let para: string[] = [];

  const flush = () => {
    const k = `b${blocks.length}`;
    if (para.length) blocks.push(<p key={k}>{inline(para.join(" "), onLink, k)}</p>);
    para = [];
    if (list) {
      const items = list.items.map((item, i) => <li key={i}>{inline(item, onLink, `${k}-${i}`)}</li>);
      blocks.push(list.ordered ? <ol key={`${k}l`}>{items}</ol> : <ul key={`${k}l`}>{items}</ul>);
      list = null;
    }
  };

  for (const raw of source.split("\n")) {
    const line = raw.trim();
    const bullet = /^[-*•]\s+(.*)$/.exec(line);
    const numbered = /^\d+[.)]\s+(.*)$/.exec(line);
    if (!line) flush();
    else if (bullet || numbered) {
      const ordered = !!numbered;
      if (para.length || (list && list.ordered !== ordered)) flush();
      list ??= { ordered, items: [] };
      list.items.push((bullet ?? numbered)![1]);
    } else {
      if (list) flush();
      para.push(line.replace(/^#{1,6}\s+/, ""));
    }
  }
  flush();
  return <>{blocks}</>;
}
