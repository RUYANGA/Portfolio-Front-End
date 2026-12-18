import Link from "next/link";
import ApiImage from "@/components/ui/ApiImage";
import { ArrowRight, Calendar, Download, MapPin } from "@/components/ui/Icons";
import type { Profile } from "@/lib/api/types";
import { NEW_TAB } from "@/lib/links";

export type Stat = { value: string; label: string };

const delay = (ms: number) => ({ "--d": `${ms}ms` }) as React.CSSProperties;

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}

/**
 * What a recruiter needs in the first ten seconds: who, what, where, available or not,
 * and the next step (see the work, take the CV, or book a call).
 */
export default function Hero({ profile, cvUrl, stats }: { profile: Profile; cvUrl: string; stats: Stat[] }) {
  const intro = profile.summary.split(/(?<=\.)\s/)[0];
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-backdrop" aria-hidden="true" />
      <div className="wrap hero-grid hero-v2">
        <div className="hero-copy">
          <ul className="hero-badges hero-enter">
            {profile.available_for_work && (
              <li className="badge badge-live">
                <span className="live-dot is-pulsing" aria-hidden="true" />
                {profile.availability_text || "Available for new roles"}
              </li>
            )}
            {profile.location && (
              <li className="badge">
                <MapPin size={14} />
                {profile.location} · open to remote
              </li>
            )}
          </ul>

          <p className="hero-kicker hero-enter" style={delay(60)}>
            {profile.name} · {profile.title}
          </p>
          <h1 id="hero-title" className="hero-title hero-enter" style={delay(120)}>
            {profile.headline}
          </h1>
          <p className="hero-intro hero-enter" style={delay(200)}>
            {intro}
          </p>

          <div className="actions hero-enter" style={delay(280)}>
            <a className="button button-primary button-lg" href="#projects">
              View my work
              <ArrowRight size={18} />
            </a>
            <a className="button button-secondary button-lg" href={cvUrl} {...NEW_TAB} download>
              <Download size={18} />
              Download CV
            </a>
            <Link className="hero-book" href="/book">
              <Calendar size={16} />
              Book a call
            </Link>
          </div>
        </div>

        <div className="hero-portrait hero-enter" style={delay(200)}>
          {profile.photo ? (
            <ApiImage
              src={profile.photo}
              alt={profile.photo_alt || `Portrait of ${profile.name}, ${profile.title}`}
              width={560}
              height={680}
              sizes="(min-width: 1024px) 380px, (min-width: 640px) 320px, 70vw"
              priority
            />
          ) : (
            <span className="hero-monogram" aria-hidden="true">
              {initials(profile.name)}
            </span>
          )}
        </div>
      </div>

      {stats.length > 0 && (
        <div className="wrap">
          <dl className="stats hero-enter" style={delay(360)}>
            {stats.map((s) => (
              <div key={s.label} className="stat">
                <dt>{s.label}</dt>
                <dd>{s.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </section>
  );
}
