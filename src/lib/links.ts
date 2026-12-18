/**
 * Make a link typed in the admin safe to use as an href.
 *
 * "www.linkedin.com/in/x" has no scheme, so a browser treats it as a path on this site
 * (https://www.ruyanga.com/www.linkedin.com/in/x). Anything that looks like a domain gets
 * https:// added; mailto:, tel:, site paths and anchors are left alone.
 */
export function externalUrl(url: string | null | undefined): string {
  const value = (url ?? "").trim();
  if (!value) return "";
  if (value.startsWith("//")) return `https:${value}`;
  if (/^(https?:|mailto:|tel:)/i.test(value) || value.startsWith("/") || value.startsWith("#")) return value;
  if (/^[\w.+-]+@[\w-]+\.[\w.-]+$/.test(value)) return `mailto:${value}`;
  if (/^[\w-]+(\.[\w-]+)+(:\d+)?(\/|$|\?|#)/.test(value)) return `https://${value}`;
  return value;
}

/** True for a link that leaves the site, which opens in a new tab. */
export const isExternal = (url: string) => /^https?:\/\//i.test(url);

/** Attributes for a link that opens in a new tab without giving the new page access to this one. */
export const NEW_TAB = { target: "_blank", rel: "noopener noreferrer" } as const;
