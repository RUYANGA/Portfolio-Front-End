import Link from "next/link";
import ProjectVisual from "@/components/site/ProjectVisual";
import ApiImage from "@/components/ui/ApiImage";
import { ArrowRight, ArrowUpRight } from "@/components/ui/Icons";
import { TechTags } from "@/components/ui/TechIcon";
import Todo from "@/components/ui/Todo";
import type { Project } from "@/lib/api/types";
import { NEW_TAB } from "@/lib/links";

const delay = (ms: number) => ({ "--d": `${ms}ms` }) as React.CSSProperties;

function host(url: string) {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** Role · team · duration, from whichever of them the case study has. */
export function projectFacts(p: Project) {
  return [p.role?.split(/[.\n]/)[0], p.team_size ? `Team of ${p.team_size}` : "", p.duration].filter(Boolean) as string[];
}

/** Up to three impact numbers; a placeholder in development until real ones are added. */
function Metrics({ project }: { project: Project }) {
  const metrics = (project.metrics ?? []).slice(0, 3);
  if (!metrics.length) return <Todo>impact metrics for {project.title} (admin → Projects → Impact metrics)</Todo>;
  return (
    <dl className="case-metrics">
      {metrics.map((m) => (
        <div key={m.label}>
          <dd>
            {m.value}
            {m.unit && <span>{m.unit}</span>}
          </dd>
          <dt>{m.label}</dt>
        </div>
      ))}
    </dl>
  );
}

/** The three strongest case studies in full, the rest as a compact grid. */
export default function CaseStudies({ featured, others }: { featured: Project[]; others: Project[] }) {
  return (
    <>
      <div className="showcase">
        {featured.map((p, i) => {
          const facts = projectFacts(p);
          return (
            <article className={`feature card${i % 2 ? " is-flipped" : ""}`} key={p.slug} data-reveal>
              <Link href={`/projects/${p.slug}`} className="feature-visual" tabIndex={-1} aria-hidden="true">
                <ProjectVisual project={p} />
              </Link>
              <div className="feature-copy">
                <div className="case-meta">
                  <span className={`badge${p.status === "production" ? " badge-live" : ""} badge-sm`}>
                    {p.status === "production" && <span className="live-dot" aria-hidden="true" />}
                    {p.status_label}
                  </span>
                  {p.url && (
                    <a href={p.url} {...NEW_TAB} className="case-link">
                      {host(p.url)}
                      <ArrowUpRight size={14} />
                      <span className="visually-hidden"> (opens in a new tab)</span>
                    </a>
                  )}
                </div>
                <h3 className="feature-title">
                  <Link href={`/projects/${p.slug}`}>{p.title}</Link>
                </h3>
                <p className="case-tagline">{p.tagline}</p>
                {facts.length > 0 && <p className="case-facts">{facts.join(" · ")}</p>}
                <p className="feature-problem">{p.problem || p.description}</p>
                <Metrics project={p} />
                <TechTags items={p.stack} label="Stack" />
                <Link className="text-link" href={`/projects/${p.slug}`}>
                  Read the case study<span className="visually-hidden">: {p.title}</span>
                  <ArrowRight size={16} />
                </Link>
              </div>
            </article>
          );
        })}
      </div>

      {others.length > 0 && (
        <div className="more-projects">
          <h3 className="subheading" data-reveal>
            More projects
          </h3>
          <ul className="project-grid">
            {others.map((p, i) => (
              <li key={p.slug} data-reveal style={delay((i % 3) * 80)}>
                <Link href={`/projects/${p.slug}`} className={`card card-link mini-card${p.cover_image ? " has-thumb" : ""}`}>
                  {p.cover_image && (
                    <span className="mini-thumb">
                      <ApiImage
                        src={p.cover_image}
                        alt={p.cover_image_alt || `${p.title} screenshot`}
                        width={640}
                        height={360}
                        sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw"
                      />
                    </span>
                  )}
                  <span className="mini-top">
                    <span className={`badge${p.status === "production" ? " badge-live" : ""} badge-sm`}>{p.status_label}</span>
                    <ArrowUpRight size={18} className="mini-arrow" />
                  </span>
                  <strong>{p.title}</strong>
                  <span className="mini-desc">{p.tagline}</span>
                  <span className="mini-stack">{p.stack.join(" · ")}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
