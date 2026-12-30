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
              // the names of these files stay the same when a picture is made again, so not longer than a week
              source: "/:dir(scene|models|img|world|video)/:path*",
              headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }],
            },
          ];
        },
      }),
};

export default nextConfig;
