/**
 * Images from the Django API (profile photo, project screenshots, certificates, lab diagrams)
 * go through next/image, which resizes them and serves WebP/AVIF. Only the API's own host is
 * allowed, read from the same variables the site uses to reach it.
 */
function apiHosts() {
  const urls = [process.env.API_URL, process.env.NEXT_PUBLIC_API_URL, "https://api.ruyanga.com", "http://localhost:8000"];
  const seen = new Set();
  return urls.filter(Boolean).flatMap((value) => {
    try {
      const { protocol, hostname, port } = new URL(value);
      const key = `${protocol}//${hostname}:${port}`;
      if (seen.has(key)) return [];
      seen.add(key);
      return [{ protocol: protocol.replace(":", ""), hostname, port, pathname: "/media/**" }];
    } catch {
      return [];
    }
  });
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    remotePatterns: apiHosts(),
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 60 * 60 * 24 * 7,
  },
};

export default nextConfig;
