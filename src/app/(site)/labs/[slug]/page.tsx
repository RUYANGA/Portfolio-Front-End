import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import BackToTop from "@/components/site/BackToTop";
import Footer from "@/components/site/Footer";
import Header from "@/components/site/Header";
import ZoomableImage from "@/components/site/ZoomableImage";
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Cloud, GitHub } from "@/components/ui/Icons";
import { DEFAULT_CV_PATH, getLab, getPortfolio, labSlug } from "@/lib/api";
import { NEW_TAB } from "@/lib/links";
import ApiImage from "@/components/ui/ApiImage";

type Params = { params: { slug: string } };

export async function generateStaticParams() {
  const { labs = [] } = await getPortfolio();
  return labs.map((l) => ({ slug: labSlug(l) }));
}

// Labs added later in the admin get their page on first visit.
export const dynamicParams = true;
export const revalidate = 60;

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const lab = await getLab(params.slug);
  if (!lab) return { title: "Lab not found", robots: { index: false } };
  const title = `${lab.title} (${lab.provider} lab)`;
  return {
    title,
    description: lab.summary.slice(0, 300),
    alternates: { canonical: `/labs/${params.slug}` },
    openGraph: { type: "article", url: `/labs/${params.slug}`, title, description: lab.summary },
    twitter: { card: "summary_large_image", title, description: lab.summary },
  };
}

/** One cloud lab: the architecture diagram, what it achieved, the services used and the repository. */
export default async function LabPage({ params }: Params) {
  const [{ profile, labs = [] }, lab] = await Promise.all([getPortfolio(), getLab(params.slug)]);
  if (!lab) notFound();

  const index = labs.findIndex((l) => l.title === lab.title);
  const next = labs.length > 1 ? labs[(index + 1) % labs.length] : null;

  return (
    <>
      <Header name={profile.name} cvUrl={profile.cv_file || DEFAULT_CV_PATH} />
      <main id="main" className="project-page">
        <article className="wrap">
          <Link className="back-link" href="/#labs">
            <ArrowLeft size={16} />
            All cloud labs
          </Link>

          <header className="project-header">
            <span className="badge hero-enter">
              <Cloud size={14} />
              {lab.provider} · {lab.category}
            </span>
            <h1 className="hero-enter" style={{ "--d": "60ms" } as React.CSSProperties}>
              {lab.title}
            </h1>
            <p className="project-lede hero-enter" style={{ "--d": "120ms" } as React.CSSProperties}>
              {lab.summary}
            </p>
            {lab.repo_url && (
              <div className="actions hero-enter" style={{ "--d": "180ms" } as React.CSSProperties}>
                <a className="button button-primary" href={lab.repo_url} {...NEW_TAB}>
                  <GitHub size={16} />
                  Templates & docs
                  <ArrowUpRight size={14} />
                </a>
              </div>
            )}
          </header>

          {lab.diagram && (
            <figure className="project-visual lab-figure" data-reveal>
              <ZoomableImage src={lab.diagram} alt={`Architecture diagram for ${lab.title}`} title={lab.title}>
                <ApiImage src={lab.diagram} alt={`Architecture diagram for ${lab.title}`} width={1600} height={900} sizes="(min-width: 1200px) 1120px, 100vw" priority />
              </ZoomableImage>
              <figcaption>Architecture of the {lab.title.toLowerCase()} lab. Select the diagram to enlarge it.</figcaption>
            </figure>
          )}

          <div className="project-body">
            <aside className="card project-facts" data-reveal>
              <dl>
                <div>
                  <dt>Provider</dt>
                  <dd>{lab.provider}</dd>
                </div>
                <div>
                  <dt>Discipline</dt>
                  <dd>{lab.category}</dd>
                </div>
                {lab.completed && (
                  <div>
                    <dt>Completed</dt>
                    <dd>{lab.completed}</dd>
                  </div>
                )}
                {lab.services.length > 0 && (
                  <div>
                    <dt>Services & tools</dt>
                    <dd>
                      <ul className="tags lab-services">
                        {lab.services.map((s) => (
                          <li key={s}>{s}</li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                )}
              </dl>
            </aside>

            <div className="project-story" data-reveal>
              {lab.highlights.length > 0 && (
                <section>
                  <h2>Key outcomes</h2>
                  <ul className="lab-points">
                    {lab.highlights.map((h) => (
                      <li key={h}>
                        <Check size={15} />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          </div>

          {next && next.title !== lab.title && (
            <Link href={`/labs/${labSlug(next)}`} className="card card-link next-project" data-reveal>
              <span>
                <span className="card-label">Next lab</span>
                <strong>{next.title}</strong>
                <span className="mini-desc">{next.category}</span>
              </span>
              <ArrowRight size={22} />
            </Link>
          )}
        </article>
      </main>
      <Footer profile={profile} />
      <BackToTop />
    </>
  );
}
