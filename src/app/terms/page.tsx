import type { Metadata } from "next";
import { Footer } from "@/components/layout/Footer";
import { LegalView } from "@/components/legal/LegalView";
import { TERMS } from "@/data/legal";

export const metadata: Metadata = { title: TERMS.title, description: TERMS.lead, alternates: { canonical: "/terms" } };

export default function TermsPage() {
  return (
    <>
      <LegalView page={TERMS} other={{ href: "/privacy", label: "Read the privacy policy" }} />
      <Footer />
    </>
  );
}
