import type { Project } from "@/lib/api/types";
import { NEW_TAB } from "@/lib/links";

function host(url: string) {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/**
 * Proof directly under the hero: the systems running in production (each a real link) and the
 * organisations behind them. Names are set as text, not copied logos, so nothing implies an
 * endorsement the organisations didn't give.
 */
export default function ProofStrip({ live, organisations }: { live: Project[]; organisations: string[] }) {
  if (!live.length && !organisations.length) return null;
  return (
    <section className="proof" aria-label="Proof of work">
      <div className="wrap proof-grid">
        {organisations.length > 0 && (
          <div className="proof-block">
            <h2 className="proof-title">Built with and for</h2>
            <ul className="proof-orgs">
              {organisations.map((o) => (
                <li key={o}>{o}</li>
              ))}
            </ul>
          </div>
        )}
        {live.length > 0 && (
          <div className="proof-block">
            <h2 className="proof-title">
              <span className="live-dot" aria-hidden="true" />
              Live in production
            </h2>
            <ul className="proof-live">
              {live.map((p) => (
                <li key={p.slug}>
                  <a href={p.url} {...NEW_TAB} title={`${p.title}: ${p.tagline}`}>
                    {host(p.url)}
                    <span className="visually-hidden"> (opens in a new tab)</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
