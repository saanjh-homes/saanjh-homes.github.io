import type { MetadataRoute } from "next";
import { EXPLORE, placeLink } from "@/data/explore";
import { HOMES } from "@/data/homes";
import { SITE } from "@/data/site";

const PAGES = ["", "/homes", ...HOMES.map((h) => `/homes/${h.key}`), "/residence", ...EXPLORE.map((p) => placeLink(p.key)), "/about", "/contact", "/terms", "/privacy"];

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((p) => ({ url: SITE.url + p, changeFrequency: "monthly", priority: p ? 0.8 : 1 }));
}
