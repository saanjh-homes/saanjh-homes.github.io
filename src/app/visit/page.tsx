import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { Footer } from "@/components/layout/Footer";
import { RevealText } from "@/components/ui/Reveal";
import { VisitForm } from "@/components/ui/VisitForm";
import { SITE } from "@/data/site";

export const metadata: Metadata = { title: "Book a visit", description: "Ask for a private visit to Saanjh above Lake Geneva." };

export default function VisitPage() {
  return (
    <>
      <div className="grid bg-stone text-ink lg:min-h-screen-s lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="relative h-[42svh] lg:h-auto">
          <Image src="/img/rooms/terrace.webp" alt="The terrace of floor 18 at sunset, with the lake below" fill priority sizes="(max-width: 1024px) 100vw, 42vw" className="object-cover object-[64%_50%]" />
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-slate/80 to-transparent" />
        </div>
        <div className="shell flex flex-col justify-center gap-10 pb-20 pt-14 lg:pb-16 lg:pt-32">
          <div>
            <RevealText as="h1" now delay={0.1} className="t-hero">Book a visit</RevealText>
            <p className="lead mt-4">Visits are private, one family at a time. {SITE.price}.</p>
          </div>
          <Suspense fallback={<div className="h-96" />}>
            <VisitForm />
          </Suspense>
        </div>
      </div>
      <Footer />
    </>
  );
}
