import type { Metadata } from "next";
import { Footer } from "@/components/layout/Footer";
import { LegalView } from "@/components/legal/LegalView";
import { PRIVACY } from "@/data/legal";

export const metadata: Metadata = { title: PRIVACY.title, description: PRIVACY.lead, alternates: { canonical: "/privacy" } };

export default function PrivacyPage() {
  return (
    <>
      <LegalView page={PRIVACY} other={{ href: "/terms", label: "Read the terms and conditions" }} />
      <Footer />
    </>
  );
}
