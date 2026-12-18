import type { Lab } from "./types";

/** A lab's address, from its title ("Secure Multi-AZ Network…" → "secure-multi-az-network…"). */
export function labSlug(lab: Pick<Lab, "title" | "slug">): string {
  if (lab.slug) return lab.slug;
  return lab.title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
