import type { EmploymentType, Experience } from "@/lib/api/types";

export const EMPLOYMENT_LABEL: Record<Exclude<EmploymentType, "">, string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  contract: "Contract",
  internship: "Internship",
  apprenticeship: "Apprenticeship",
};

/**
 * The role's employment type: the one set in the admin, otherwise read from an unambiguous
 * role title ("… Intern", "… Apprenticeship"). Anything else stays unknown rather than guessed.
 */
export function employmentType(job: Experience): EmploymentType {
  if (job.employment_type) return job.employment_type;
  if (/\bintern(ship)?\b/i.test(job.role)) return "internship";
  if (/\bapprentice(ship)?\b/i.test(job.role)) return "apprenticeship";
  return "";
}

/** Internships and apprenticeships: shown, but not counted as engineering roles. */
export const isTraining = (job: Experience) => ["internship", "apprenticeship"].includes(employmentType(job));

export type CompanyGroup = { company: string; location: string; current: boolean; roles: Experience[] };

/** Roles grouped under their company, in the order the companies first appear (newest first). */
export function groupByCompany(jobs: Experience[]): CompanyGroup[] {
  const groups = new Map<string, CompanyGroup>();
  for (const job of jobs) {
    const key = job.company.trim().toLowerCase();
    const group = groups.get(key) ?? { company: job.company, location: job.location, current: false, roles: [] };
    group.roles.push(job);
    group.current ||= job.is_current;
    groups.set(key, group);
  }
  return [...groups.values()];
}
