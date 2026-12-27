import type { MetadataRoute } from "next";
import { SITE } from "@/data/site";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/residence", "/cars", "/visit"].map((p) => ({ url: SITE.url + p, changeFrequency: "monthly", priority: p ? 0.8 : 1 }));
}
