import Link from "next/link";
import SiteAssistant from "@/components/site/assistant/SiteAssistant";
import { ArrowLeft } from "@/components/ui/Icons";

export default function NotFound() {
  return (
    <>
      <main id="main" className="wrap not-found">
        <p className="eyebrow">Error 404</p>
        <h1>Page not found</h1>
        <p className="project-lede">
          This address doesn&apos;t match any page on the site.
        </p>
        <Link className="button button-primary" href="/">
          <ArrowLeft size={16} />
          Back to the homepage
        </Link>
      </main>
      {/* Outside the (site) layout, so the chat is added here: visitors who land on a dead link can still ask. */}
      <SiteAssistant />
    </>
  );
}
