import type { MetadataRoute } from "next";
import { HOMES } from "@/data/homes";
import { SITE } from "@/data/site";

const PAGES = ["", "/homes", ...HOMES.map((h) => `/homes/${h.key}`), "/residence", "/cars", "/about", "/contact", "/visit", "/terms", "/privacy"];

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((p) => ({ url: SITE.url + p, changeFrequency: "monthly", priority: p ? 0.8 : 1 }));
}
