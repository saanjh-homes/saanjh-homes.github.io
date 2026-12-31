import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import type { NextConfig } from "next";

/** Two ways to build the same project:
 *  npm run build          the normal Next.js app, for a host that runs Node (Vercel, Netlify, your own server)
 *  npm run build:github   plain files in the folder "out", for GitHub Pages, which only serves files */
const STATIC = process.env.NEXT_PUBLIC_STATIC === "1";

/** folders with pictures, films and 3D files */
const FILES = ["scene", "models", "img", "world", "video"];
/** A short mark for every folder, made from the content of its files (at most three folders deep: "world/places/gym"). src/lib/file.ts puts it into the address, so a file that was made again is never taken from the memory of a browser */
function marks() {
  const all = new Map<string, ReturnType<typeof createHash>>();
  const read = (dir: string[]) => {
    for (const f of readdirSync(join(process.cwd(), "public", ...dir), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      if (f.name.startsWith(".")) continue;
      if (f.isDirectory()) {
        read([...dir, f.name]);
        continue;
      }
      const key = dir.slice(0, 3).join("/");
      if (!all.has(key)) all.set(key, createHash("sha1"));
      all.get(key)!.update(f.name).update(readFileSync(join(process.cwd(), "public", ...dir, f.name)));
    }
  };
  FILES.forEach((d) => read([d]));
  return JSON.stringify(Object.fromEntries([...all].map(([k, h]) => [k, h.digest("hex").slice(0, 6)])));
}
// the helpers of a build read this file again: they get the marks from the first one
process.env.SAANJH_MARKS ??= marks();

const nextConfig: NextConfig = {
  env: { FILE_MARKS: process.env.SAANJH_MARKS },
  reactStrictMode: true,
  poweredByHeader: false,
  // the round developer badge covered the button "Walk" on phone size. Errors are still shown
  devIndicators: false,
  // finished AVIF files in four widths, so the pictures are the same on every host. The list also stands in website-tools/pictures.mjs
  images: { loader: "custom", loaderFile: "./src/lib/pictures.ts", imageSizes: [480], deviceSizes: [800, 1440, 2560] },
  // files that need a server end in ".server.ts" (src/app/api). Without a server they are left out
  pageExtensions: STATIC ? ["tsx", "ts"] : ["server.ts", "tsx", "ts"],
  ...(STATIC
    ? { output: "export" as const, trailingSlash: true }
    : {
        // the page "Book a visit" is part of the contact page since 28 December 2026. The chosen floor or car in the address comes along
        async redirects() {
          return [
            { source: "/visit", destination: "/contact", permanent: false },
            // the cars stand in the parking since 29 December 2026. The chosen car in the address comes along
            { source: "/cars", destination: "/parking", permanent: false },
          ];
        },
        async headers() {
          return [
            {
              source: "/:path*",
              headers: [
                { key: "X-Content-Type-Options", value: "nosniff" },
                { key: "X-Frame-Options", value: "SAMEORIGIN" },
                { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
                // only the homepage asks for the place, and only after a click
                { key: "Permissions-Policy", value: "geolocation=(self), camera=(), microphone=()" },
              ],
            },
            {
              // kept for a week. A file that was made again has another mark in its address (src/lib/file.ts). While we work on the site the browser asks every time
              source: `/:dir(${FILES.join("|")})/:path*`,
              headers: [{ key: "Cache-Control", value: process.env.NODE_ENV === "development" ? "no-cache" : "public, max-age=604800, stale-while-revalidate=2592000" }],
            },
          ];
        },
      }),
};

export default nextConfig;
