import { getPortfolio } from "@/lib/api";

export const revalidate = 60;

export async function GET() {
  const { projects } = await getPortfolio();
  const paths = ["/", "/book", ...projects.filter((project) => project.slug).map((project) => `/projects/${project.slug}`)];
  return Response.json({ paths: Array.from(new Set(paths)) });
}
