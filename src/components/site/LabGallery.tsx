"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Lab } from "@/lib/api/types";
import { labSlug } from "@/lib/api/slug";
import { track } from "@/lib/analytics";
import { ArrowRight, Cloud } from "@/components/ui/Icons";
import ApiImage from "@/components/ui/ApiImage";

/** Cloud lab cards with a topic filter. Each card links to the lab's own page. */
export default function LabGallery({ labs }: { labs: Lab[] }) {
  const [topic, setTopic] = useState<string>("all");

  const topics = useMemo(() => {
    const counts = new Map<string, number>();
    labs.forEach((l) => counts.set(l.category, (counts.get(l.category) ?? 0) + 1));
    return [...counts.entries()];
  }, [labs]);

  const shown = topic === "all" ? labs : labs.filter((l) => l.category === topic);

  return (
    <>
      {topics.length > 1 && (
        <div className="lab-filters" role="group" aria-label="Filter labs by topic" data-reveal>
          {[["all", labs.length] as const, ...topics].map(([key, count]) => (
            <button
              key={key}
              type="button"
              className={`lab-filter${topic === key ? " is-active" : ""}`}
              aria-pressed={topic === key}
              onClick={() => setTopic(key)}
            >
              {key === "all" ? "All labs" : key}
              <span className="lab-filter-count">{count}</span>
            </button>
          ))}
        </div>
      )}

      <ul className="lab-grid" aria-live="polite">
        {shown.map((lab) => {
          const href = `/labs/${labSlug(lab)}`;
          return (
            <li key={lab.title} className="card lab-card">
              <Link href={href} className="lab-visual" tabIndex={-1} aria-hidden="true" onClick={() => track("lab_open")}>
                {lab.diagram ? (
                  <ApiImage
                    src={lab.diagram}
                    alt={`Architecture diagram: ${lab.title}`}
                    width={640}
                    height={360}
                    sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw"
                  />
                ) : (
                  <span className="lab-visual-empty">
                    <Cloud size={30} />
                    <span>{lab.category}</span>
                  </span>
                )}
              </Link>

              <div className="lab-body">
                <p className="lab-meta">
                  <span className="lab-provider">{lab.provider}</span>
                  <span className="lab-category">{lab.category}</span>
                </p>
                <h3 className="lab-title">{lab.title}</h3>
                <p className="lab-summary is-clamped">{lab.summary}</p>
                <Link href={href} className="lab-details-btn" onClick={() => track("lab_open")}>
                  View details<span className="visually-hidden">: {lab.title}</span>
                  <ArrowRight size={16} />
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
