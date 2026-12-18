import Link from "next/link";
import BackToTop from "@/components/site/BackToTop";
import CertificateGallery from "@/components/site/CertificateGallery";
import ContactForm from "@/components/site/ContactForm";
import CopyEmail from "@/components/site/CopyEmail";
import LabGallery from "@/components/site/LabGallery";
import Footer from "@/components/site/Footer";
import Header from "@/components/site/Header";
import CaseStudies from "@/components/site/home/CaseStudies";
import Engineering from "@/components/site/home/Engineering";
import ExperienceTimeline from "@/components/site/home/ExperienceTimeline";
import Hero, { type Stat } from "@/components/site/home/Hero";
import ProofStrip from "@/components/site/home/ProofStrip";
import Skills from "@/components/site/home/Skills";
import Testimonials from "@/components/site/home/Testimonials";
import { ArrowRight, Award, GraduationCap, Mail, MapPin, Phone } from "@/components/ui/Icons";
import { DEFAULT_CV_PATH, getPortfolio } from "@/lib/api";
import { isTraining } from "@/lib/experience";
import "@/styles/home.css";

const PUBLIC_API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

// Re-render at most once a minute (and instantly after an admin save). Declared here rather
// than relying on the data fetch, so it holds even if the API was unreachable at build time.
export const revalidate = 60;

/** Case studies shown in full on the homepage; the rest go in the compact grid. */
const FEATURED_COUNT = 3;

function SectionHead({ id, eyebrow, title, lede }: { id: string; eyebrow: string; title: string; lede?: string }) {
  return (
    <header className="section-head" data-reveal>
      <p className="eyebrow">{eyebrow}</p>
      <h2 id={id} className="section-title">
        {title}
      </h2>
      {lede && <p className="section-lede">{lede}</p>}
    </header>
  );
}

export default async function HomePage() {
  const { profile, experiences, projects, labs = [], skill_groups, education, certifications, contact_subjects, testimonials = [], core_skills } =
    await getPortfolio();

  const inProduction = projects.filter((p) => p.status === "production");
  const live = inProduction.filter((p) => p.url);
  // The three strongest: those marked featured first, in the admin's order.
  const ranked = [...projects.filter((p) => p.featured), ...projects.filter((p) => !p.featured)];
  const featured = ranked.slice(0, FEATURED_COUNT);
  const others = ranked.slice(FEATURED_COUNT);
  const cvUrl = profile.cv_file || DEFAULT_CV_PATH;
  const github = profile.socials.find((s) => /github\.com/i.test(s.url))?.url;
  const years = profile.years_experience ?? profile.summary.match(/(\d+)\+?\s*years/i)?.[1];
  // Internships, apprenticeships and training don't count as engineering roles.
  const engineeringRoles = experiences.filter((e) => !isTraining(e));
  const labProviders = [...new Set(labs.map((l) => l.provider))].join(" & ");

  const stats = [
    years && { value: `${years}+`, label: "Years building production software" },
    inProduction.length > 0 && { value: String(inProduction.length), label: "Systems running in production" },
    engineeringRoles.length > 0 && { value: String(engineeringRoles.length), label: "Engineering roles" },
    labs.length > 0 && { value: String(labs.length), label: `${labProviders || "Cloud"} labs built as code` },
  ].filter(Boolean) as Stat[];

  // Organisations behind the work: employers (not internships) and the university.
  const organisations = [
    ...new Set([...engineeringRoles.map((e) => e.company.trim()), ...education.map((e) => e.institution.split(",")[0].trim())].filter(Boolean)),
  ];

  // What the live API panel shows before (or instead of) a live response.
  const apiSnapshot = {
    name: profile.name,
    title: profile.title,
    location: profile.location,
    available_for_work: profile.available_for_work,
    systems_in_production: inProduction.length,
    stack: skill_groups[0]?.skills.slice(0, 6) ?? [],
  };

  return (
    <>
      <Header name={profile.name} cvUrl={cvUrl} />
      <main id="main">
        <Hero profile={profile} cvUrl={cvUrl} stats={stats} />
        <ProofStrip live={live} organisations={organisations} />

        {/* ---------- Case studies ---------- */}
        <section id="projects" className="section" aria-labelledby="projects-title">
          <div className="wrap">
            <SectionHead id="projects-title" eyebrow="Selected work" title="Case studies" lede={profile.projects_intro} />
            <CaseStudies featured={featured} others={others} />
          </div>
        </section>

        {/* ---------- Experience ---------- */}
        <section id="experience" className="section section-alt" aria-labelledby="experience-title">
          <div className="wrap">
            <SectionHead id="experience-title" eyebrow="Experience" title="Where I've worked" lede={profile.experience_intro} />
            <ExperienceTimeline experiences={experiences} />
          </div>
        </section>

        {/* ---------- Testimonials (only when some are published) ---------- */}
        {testimonials.length > 0 && (
          <section id="testimonials" className="section" aria-labelledby="testimonials-title">
            <div className="wrap">
              <SectionHead id="testimonials-title" eyebrow="Testimonials" title="What colleagues say" />
              <Testimonials items={testimonials} />
            </div>
          </section>
        )}

        {/* ---------- Cloud labs ---------- */}
        {labs.length > 0 && (
          <section id="labs" className={`section${testimonials.length > 0 ? " section-alt" : ""}`} aria-labelledby="labs-title">
            <div className="wrap">
              <SectionHead
                id="labs-title"
                eyebrow="Cloud labs"
                title={`Hands-on ${labProviders} infrastructure`}
                lede="Production-style environments I designed and deployed end to end: written as code, delivered from Git, and built to the security and reliability standards a real client expects."
              />
              <LabGallery labs={labs} />
            </div>
          </section>
        )}

        {/* ---------- Engineering ---------- */}
        <section id="engineering" className={`section${testimonials.length > 0 ? "" : " section-alt"}`} aria-labelledby="engineering-title">
          <div className="wrap">
            <SectionHead id="engineering-title" eyebrow="Engineering" title={profile.about_heading || "How I build"} />
            <Engineering apiUrl={PUBLIC_API} snapshot={apiSnapshot} githubUrl={github} intro={profile.about || undefined} />
          </div>
        </section>

        {/* ---------- Skills ---------- */}
        <section id="skills" className="section" aria-labelledby="skills-title">
          <div className="wrap">
            <SectionHead id="skills-title" eyebrow="Skills" title="Technical toolkit" lede={profile.skills_intro} />
            <Skills groups={skill_groups} core={core_skills} />
          </div>
        </section>

        {/* ---------- Credentials ---------- */}
        <section id="credentials" className="section section-alt" aria-labelledby="cred-title">
          <div className="wrap">
            <SectionHead id="cred-title" eyebrow="Credentials" title="Education & certifications" />
            <div className="cred-grid cred-grid-single">
              <div className="card" data-reveal>
                <h3 className="card-heading">
                  <span className="skill-icon">
                    <GraduationCap size={18} />
                  </span>
                  Education
                </h3>
                <ul className="cred-list">
                  {education.map((e) => (
                    <li key={e.degree}>
                      <div>
                        <strong>{e.degree}</strong>
                        <span className="cred-sub">{e.institution}</span>
                        {e.coursework && <span className="cred-sub cred-note">Coursework: {e.coursework}</span>}
                      </div>
                      {e.period && <span className="cred-date">{e.period}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="cert-section">
              <h3 className="subheading cert-heading" data-reveal>
                <span className="skill-icon">
                  <Award size={18} />
                </span>
                Certifications
                <span className="cert-count">{certifications.length}</span>
              </h3>
              <CertificateGallery items={certifications} />
            </div>
          </div>
        </section>

        {/* ---------- Contact ---------- */}
        <section id="contact" className="section" aria-labelledby="contact-title">
          <div className="wrap">
            <div className="contact-panel" data-reveal>
              <div className="contact-intro">
                <p className="eyebrow eyebrow-inverse">Contact</p>
                <h2 id="contact-title" className="section-title">
                  {profile.contact_heading || "Get in touch"}
                </h2>
                {profile.contact_intro && <p className="section-lede">{profile.contact_intro}</p>}
                <ul className="contact-list">
                  <li>
                    <span className="contact-icon">
                      <Mail size={18} />
                    </span>
                    <span className="contact-emails">
                      <span className="contact-label">Email</span>
                      <CopyEmail email={profile.email} />
                    </span>
                  </li>
                  {profile.phone && (
                    <li>
                      <span className="contact-icon">
                        <Phone size={18} />
                      </span>
                      <span>
                        <span className="contact-label">Phone</span>
                        <a href={`tel:${profile.phone.replace(/\s/g, "")}`}>{profile.phone}</a>
                      </span>
                    </li>
                  )}
                  <li>
                    <span className="contact-icon">
                      <MapPin size={18} />
                    </span>
                    <span>
                      <span className="contact-label">Location</span>
                      {profile.location} · Remote across time zones
                    </span>
                  </li>
                </ul>
                <Link href="/book" className="book-cta">
                  <span className="book-cta-icon">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <rect x="3" y="4" width="18" height="18" rx="2" />
                      <path d="M16 2v4M8 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01" />
                    </svg>
                  </span>
                  <span className="book-cta-text">
                    <strong>Prefer to talk?</strong>
                    <span>Book a video call at a time that suits you. The calendar invitation arrives straight away.</span>
                  </span>
                  <span className="book-cta-button">
                    Book a call
                    <ArrowRight size={16} className="book-cta-arrow" />
                  </span>
                </Link>
              </div>
              <div className="contact-form-wrap">
                <ContactForm apiUrl={PUBLIC_API} email={profile.email} subjects={contact_subjects ?? []} />
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer profile={profile} />
      <BackToTop />
    </>
  );
}
