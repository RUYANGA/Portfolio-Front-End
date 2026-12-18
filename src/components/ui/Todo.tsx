/**
 * A visible reminder of content still to be written, e.g. <Todo>real metric</Todo>.
 *
 * Shown only in development (and in preview deployments when NEXT_PUBLIC_SHOW_TODOS=true),
 * never on the live site, so visitors don't see placeholders and nothing is ever invented.
 */
export const SHOW_TODOS = process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_SHOW_TODOS === "true";

export default function Todo({ children }: { children: React.ReactNode }) {
  if (!SHOW_TODOS) return null;
  return <span className="todo">TODO: {children}</span>;
}
