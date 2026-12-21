import AssistantLauncher from "@/components/site/assistant/AssistantLauncher";
import { getPortfolio } from "@/lib/api";

const PUBLIC_API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

/** Public pages: the "Ask Merci's AI" chat is available on every one of them. */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await getPortfolio();
  const firstName = profile.name.split(" ")[0] || profile.name;
  return (
    <>
      {children}
      <AssistantLauncher apiUrl={PUBLIC_API} name={firstName} />
    </>
  );
}
