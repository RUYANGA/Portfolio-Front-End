import LiveApi from "@/components/site/LiveApi";
import { ArrowUpRight, Code, FileText, GitHub, Server } from "@/components/ui/Icons";
import Todo from "@/components/ui/Todo";
import { NEW_TAB } from "@/lib/links";

/** Set on Vercel once they exist; each link appears only when its address is set. */
const SOURCE_URL = process.env.NEXT_PUBLIC_SOURCE_URL || "";
const API_DOCS_URL = process.env.NEXT_PUBLIC_API_DOCS_URL || "";

type Props = { apiUrl: string; snapshot: unknown; githubUrl?: string; intro?: string };

/**
 * Practising what the CV claims: this site's own API answering live, and links to the code,
 * API docs and CI that back it.
 */
export default function Engineering({ apiUrl, snapshot, githubUrl, intro }: Props) {
  const links = [
    githubUrl && { href: githubUrl, icon: <GitHub size={18} />, title: "GitHub", text: "Repositories, including the infrastructure-as-code behind the cloud labs." },
    SOURCE_URL && { href: SOURCE_URL, icon: <Code size={18} />, title: "This site's source", text: "Next.js frontend: typed API client, tests and CI." },
    API_DOCS_URL && { href: API_DOCS_URL, icon: <FileText size={18} />, title: "API documentation", text: "The Django REST API that serves every page of this portfolio." },
  ].filter(Boolean) as { href: string; icon: React.ReactNode; title: string; text: string }[];

  return (
    <div className="eng-grid">
      <div className="eng-copy" data-reveal>
        {intro && <p className="eng-intro">{intro}</p>}
        <ul className="eng-facts">
          <li>
            <Server size={18} />
            <span>
              <strong>Django REST API</strong> serves all the content on this page, edited from a dashboard I built.
            </span>
          </li>
          <li>
            <Code size={18} />
            <span>
              <strong>Next.js frontend</strong> rendered on the server and cached, with type-checking, end-to-end tests and a broken-link check on every
              change.
            </span>
          </li>
        </ul>
        {links.length > 0 && (
          <ul className="eng-links">
            {links.map((l) => (
              <li key={l.title}>
                <a className="card card-link eng-link" href={l.href} {...NEW_TAB}>
                  <span className="eng-link-icon">{l.icon}</span>
                  <span>
                    <strong>
                      {l.title}
                      <ArrowUpRight size={14} />
                    </strong>
                    <span>{l.text}</span>
                  </span>
                  <span className="visually-hidden"> (opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        )}
        {SOURCE_URL ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="eng-badge" src={`${SOURCE_URL.replace(/\/$/, "")}/actions/workflows/ci.yml/badge.svg`} alt="CI status" width={120} height={20} />
        ) : (
          <Todo>set NEXT_PUBLIC_SOURCE_URL (public repo) to show the source link and CI badge</Todo>
        )}
        {!API_DOCS_URL && <Todo>publish API docs and set NEXT_PUBLIC_API_DOCS_URL</Todo>}
      </div>
      <div data-reveal>
        <LiveApi apiUrl={apiUrl} fallback={snapshot} />
      </div>
    </div>
  );
}
