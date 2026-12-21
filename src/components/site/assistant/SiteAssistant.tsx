import AssistantLauncher from "@/components/site/assistant/AssistantLauncher";
import { getPortfolio } from "@/lib/api";

const PUBLIC_API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

/** The "Ask Merci's AI" chat button, named after the profile. Used on every public page. */
export default async function SiteAssistant() {
  const { profile } = await getPortfolio();
  const firstName = profile.name.split(" ")[0] || profile.name;
  return <AssistantLauncher apiUrl={PUBLIC_API} name={firstName} />;
}
