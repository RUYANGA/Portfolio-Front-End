import ApiImage from "@/components/ui/ApiImage";
import { LinkedIn, Quote } from "@/components/ui/Icons";
import type { Testimonial } from "@/lib/api/types";
import { NEW_TAB } from "@/lib/links";

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}

/** Published testimonials as quote cards. Renders nothing when there are none. */
export default function Testimonials({ items }: { items: Testimonial[] }) {
  if (!items.length) return null;
  return (
    <ul className="quotes">
      {items.map((t) => (
        <li key={`${t.name}-${t.company}`} className="card quote" data-reveal>
          <Quote size={22} className="quote-mark" />
          <blockquote>
            <p>{t.quote}</p>
          </blockquote>
          <figure className="quote-by">
            {t.photo ? (
              <ApiImage className="quote-photo" src={t.photo} alt={t.photo_alt || `Photo of ${t.name}`} width={96} height={96} sizes="48px" />
            ) : (
              <span className="quote-photo" aria-hidden="true">
                {initials(t.name)}
              </span>
            )}
            <figcaption>
              <strong>{t.name}</strong>
              <span>
                {t.title}
                {t.company && `, ${t.company}`}
              </span>
              {t.relationship && <span className="quote-rel">{t.relationship}</span>}
            </figcaption>
            {t.linkedin_url && (
              <a className="quote-in" href={t.linkedin_url} {...NEW_TAB} aria-label={`${t.name} on LinkedIn (opens in a new tab)`}>
                <LinkedIn size={16} />
              </a>
            )}
          </figure>
        </li>
      ))}
    </ul>
  );
}
