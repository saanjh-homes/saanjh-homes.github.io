import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { CurtainProvider } from "@/components/layout/Curtain";
import { Fps } from "@/components/layout/Fps";
import { PageArrows } from "@/components/layout/PageArrows";
import { Header } from "@/components/layout/Header";
import { ContactDialog } from "@/components/contact/ContactDialog";
import { NoGraphics } from "@/components/notice/NoGraphics";
import { NoScript } from "@/components/notice/NoScript";
import { SmoothScroll } from "@/components/layout/SmoothScroll";
import { StageLayer } from "@/components/scene/Stage";
import { SITE } from "@/data/site";
import "./styles.css";

const forum = localFont({ src: "../fonts/Forum.woff2", variable: "--font-forum", display: "swap", weight: "400" });
const hanken = localFont({
  src: [
    { path: "../fonts/HankenGrotesk-Regular.woff2", weight: "400" },
    { path: "../fonts/HankenGrotesk-SemiBold.woff2", weight: "600" },
  ],
  variable: "--font-hanken",
  display: "swap",
});

const text = "Forty homes above Lake Geneva, one on each floor. See the tower in your own weather and at your own hour, choose a floor and walk through a full-floor home.";
export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: "Saanjh, forty homes above Lake Geneva", template: "%s | Saanjh" },
  description: text,
  openGraph: { type: "website", siteName: SITE.name, title: "Saanjh, forty homes above Lake Geneva", description: text, images: [{ url: "/scene/share.jpg", width: 1200, height: 630, alt: "The Saanjh tower at sunset above Lake Geneva" }] },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#2a3340", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${forum.variable} ${hanken.variable} antialiased`} suppressHydrationWarning>
      <body>
        {/* "opening" holds the loader of the homepage. If a script of the page does not arrive, nobody would take it away: then the page opens by itself after 12 seconds (lib/opening.ts) */}
        <script dangerouslySetInnerHTML={{ __html: "(function(c){c.add('js');if(/^\\/?$/.test(location.pathname)&&location.hash.length<2){c.add('opening');setTimeout(function(){c.contains('opening')&&c.replace('opening','opened')},12000)}})(document.documentElement.classList)" }} />
        <a href="#main" className="cta fixed left-4 top-4 z-[100] -translate-y-24 focus:translate-y-0">Skip to the content</a>
        <CurtainProvider>
          <Header />
          {/* the living scene of the homepage stands here, behind the scrolling content */}
          <StageLayer />
          <SmoothScroll>
            <main id="main">{children}</main>
          </SmoothScroll>
          <PageArrows />
          <ContactDialog />
          <NoGraphics />
          <Fps />
        </CurtainProvider>
        <NoScript />
      </body>
    </html>
  );
}
