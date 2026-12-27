import type { Metadata } from "next";
import { ContactView } from "@/components/contact/ContactView";
import { Footer } from "@/components/layout/Footer";

export const metadata: Metadata = { title: "Contact", description: "Ask about a home, a price or a visit to Saanjh above Lake Geneva.", alternates: { canonical: "/contact" } };

export default function ContactPage() {
  return (
    <>
      <ContactView />
      <Footer />
    </>
  );
}
