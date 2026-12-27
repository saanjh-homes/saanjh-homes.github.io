import type { NextConfig } from "next";

/** Two ways to build the same project:
 *  npm run build          the normal Next.js app, for a host that runs Node (Vercel, Netlify, your own server)
 *  npm run build:github   plain files in the folder "out", for GitHub Pages, which only serves files */
const STATIC = process.env.NEXT_PUBLIC_STATIC === "1";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // the round developer badge covered the button "Walk" on phone size. Errors are still shown
  devIndicators: false,
  // files that need a server end in ".server.ts" (src/app/api). Without a server they are left out
  pageExtensions: STATIC ? ["tsx", "ts"] : ["server.ts", "tsx", "ts"],
  ...(STATIC
    ? { output: "export" as const, trailingSlash: true, images: { unoptimized: true } }
    : {
        images: { formats: ["image/avif" as const, "image/webp" as const], qualities: [75, 82] },
        async headers() {
          return [
            {
              source: "/:dir(scene|models|img)/:path*",
              headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
            },
          ];
        },
      }),
};

export default nextConfig;
