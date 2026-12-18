import { unstable_noStore as noStore } from "next/cache";
import { externalUrl } from "@/lib/links";
import fallbackData from "./fallback.json";
import { labSlug } from "./slug";
import type { Lab, Portfolio, Project, ProjectStatus } from "./types";

const API_URL = (process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");

/** Pages rebuild in the background at most once a minute, so admin edits appear without a redeploy. */
const REVALIDATE_SECONDS = 60;

const STATUS_LABELS: Record<ProjectStatus, string> = {
  production: "In production",
  completed: "Completed",
  in_progress: "In progress",
};

/** The bundled copy of the content, used when the API can't be reached (e.g. during a first build). */
function fallback(): Portfolio {
  const d = fallbackData as unknown as {
    profile: Omit<Portfolio["profile"], "photo" | "cv_file">;
    projects: Omit<Project, "status_label" | "repo_url" | "cover_image">[];
    certifications: (Omit<Portfolio["certifications"][number], "image"> & { image?: string })[];
    labs?: Omit<Lab, "diagram">[];
  } & Omit<Portfolio, "profile" | "projects" | "certifications" | "labs">;
  return {
    ...d,
    profile: { ...d.profile, photo: null, cv_file: null },
    certifications: d.certifications.map((c) => ({ ...c, image: c.image || null })),
    labs: (d.labs ?? []).map((l) => ({ ...l, diagram: null })),
    projects: d.projects.map((p) => ({
      ...p,
      repo_url: "",
      cover_image: null,
      status_label: STATUS_LABELS[p.status as ProjectStatus] ?? p.status,
    })),
  };
}

/** Every link that came from the admin, with https:// added where it was left out. */
function withCleanLinks(data: Portfolio): Portfolio {
  return {
    ...data,
    profile: { ...data.profile, socials: data.profile.socials.map((s) => ({ ...s, url: externalUrl(s.url) })) },
    projects: data.projects.map((p) => ({ ...p, url: externalUrl(p.url), repo_url: externalUrl(p.repo_url) })),
    testimonials: (data.testimonials ?? []).map((t) => ({ ...t, linkedin_url: externalUrl(t.linkedin_url) })),
    labs: (data.labs ?? []).map((l) => ({ ...l, repo_url: externalUrl(l.repo_url) })),
    certifications: data.certifications.map((c) => ({ ...c, credential_url: externalUrl(c.credential_url) })),
  };
}

/** Bundled certificate pictures by name, so the site can still show one if the API's media file is missing. */
function withBundledImages(data: Portfolio): Portfolio {
  const bundled = new Map(fallback().certifications.map((c) => [c.name, c.image]));
  return {
    ...data,
    certifications: data.certifications.map((c) => ({
      ...c,
      image: c.image || bundled.get(c.name) || null,
      fallback_image: bundled.get(c.name) || null,
    })),
  };
}

/** Cache tag for the portfolio data; the admin proxy clears it after every save. */
export const PORTFOLIO_TAG = "portfolio";

/**
 * The portfolio from the API, cached for a minute (and cleared instantly after an admin save).
 *
 * When the API can't be reached:
 * - during the build, the bundled copy is used; the page is rebuilt from the API within a minute
 * - at runtime, the bundled copy is shown but never cached (noStore), so a background refresh
 *   that fails keeps serving the last good page instead of replacing it with the fallback
 */
export async function getPortfolio(): Promise<Portfolio> {
  try {
    const res = await fetch(`${API_URL}/api/portfolio/`, {
      next: { revalidate: REVALIDATE_SECONDS, tags: [PORTFOLIO_TAG] },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`API responded ${res.status}`);
    const data = (await res.json()) as Portfolio;
    if (!data.profile) throw new Error("API has no profile yet");
    return withCleanLinks(withBundledImages(data));
  } catch (error) {
    console.warn(`[portfolio] Using bundled content: ${(error as Error).message}`);
    if (process.env.NEXT_PHASE !== "phase-production-build") noStore();
    return withCleanLinks(fallback());
  }
}

export async function getProject(slug: string): Promise<Project | undefined> {
  const { projects } = await getPortfolio();
  return projects.find((p) => p.slug === slug);
}

export { labSlug };

export const DEFAULT_CV_PATH = "/Merci_Ruyanga_CV.pdf";

export async function getLab(slug: string): Promise<Lab | undefined> {
  const { labs = [] } = await getPortfolio();
  return labs.find((l) => labSlug(l) === slug);
}
