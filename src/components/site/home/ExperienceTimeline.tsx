import { TechTags } from "@/components/ui/TechIcon";
import type { Experience } from "@/lib/api/types";
import { EMPLOYMENT_LABEL, employmentType, groupByCompany, isTraining } from "@/lib/experience";

const MAX_POINTS = 4;

function TypeTag({ job }: { job: Experience }) {
  const type = employmentType(job);
  if (!type) return null;
  return <span className={`type-tag${isTraining(job) ? " is-training" : ""}`}>{EMPLOYMENT_LABEL[type]}</span>;
}

/**
 * Roles grouped under their company (one card per company, newest first), each with its
 * employment type, so internships and apprenticeships are clearly marked as such.
 */
export default function ExperienceTimeline({ experiences }: { experiences: Experience[] }) {
  const groups = groupByCompany(experiences);
  return (
    <ol className="xp">
      {groups.map((g) => (
        <li key={g.company} className="card xp-company" data-reveal>
          <header className="xp-head">
            <span className="xp-mark" aria-hidden="true">
              {g.company.slice(0, 1).toUpperCase()}
            </span>
            <div>
              <h3 className="xp-name">{g.company}</h3>
              {g.location && <p className="xp-where">{g.location}</p>}
            </div>
            {g.current && <span className="badge badge-live badge-sm">Current</span>}
          </header>

          <ol className={`xp-roles${g.roles.length > 1 ? " is-multi" : ""}`}>
            {g.roles.map((job) => (
              <li key={`${job.role}-${job.period}`} className="xp-role">
                <div className="xp-role-head">
                  <h4 className="xp-title">{job.role}</h4>
                  <TypeTag job={job} />
                  <span className="xp-period">{job.period}</span>
                </div>
                {job.summary && <p className="xp-summary">{job.summary}</p>}
                {job.highlights.length > 0 && (
                  <ul className="job-points">
                    {job.highlights.slice(0, MAX_POINTS).map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>
                )}
                {job.technologies.length > 0 && <TechTags items={job.technologies} label="Technologies" />}
              </li>
            ))}
          </ol>
        </li>
      ))}
    </ol>
  );
}
