import type { MetadataRoute } from "next";
import { SITE } from "@/data/site";

export const dynamic = "force-static";

/** Closed for search engines until NEXT_PUBLIC_SITE_URL is set to the real address. The preview on github.io stays closed too. */
export default function robots(): MetadataRoute.Robots {
  const live = SITE.url.startsWith("https://") && !SITE.url.endsWith(".github.io");
  return { rules: { userAgent: "*", ...(live ? { allow: "/", disallow: "/api/" } : { disallow: "/" }) }, ...(live ? { sitemap: `${SITE.url}/sitemap.xml` } : {}) };
}
