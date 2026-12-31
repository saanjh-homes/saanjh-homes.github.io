import type { Metadata } from "next";
import { PageLink } from "@/components/layout/Curtain";
import { file } from "@/lib/file";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="shell relative flex min-h-screen-s flex-col items-start justify-center gap-6 bg-slate bg-cover bg-[50%_40%]" style={{ backgroundImage: `url(${file("/scene/night-m.webp")})` }}>
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-deep via-deep/80 to-deep/20" />
      <h1 className="relative max-w-[14ch] t-hero">This floor does not exist</h1>
      <p className="lead relative">The tower has forty floors, but this address leads to none of them.</p>
      <PageLink href="/" className="cta relative">Back to the tower</PageLink>
    </div>
  );
}
