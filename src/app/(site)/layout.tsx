import SiteAssistant from "@/components/site/assistant/SiteAssistant";

/** Public pages: the "Ask Merci's AI" chat is available on every one of them. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <SiteAssistant />
    </>
  );
}
