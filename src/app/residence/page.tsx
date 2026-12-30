import type { Metadata } from "next";
import { Footer } from "@/components/layout/Footer";
import { Residence } from "@/components/residence/Residence";
import { InOnePiece } from "@/components/ui/InOnePiece";

export const metadata: Metadata = { title: "One home on the whole floor", description: "Look into your floor from above, walk through its twelve rooms and look around, in morning, afternoon, evening or night light." };

export default function ResidencePage() {
  return (
    <>
      <InOnePiece id="explorer" />
      <Residence />
      <Footer />
    </>
  );
}
