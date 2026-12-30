import type { Metadata } from "next";
import { Footer } from "@/components/layout/Footer";
import { ExploreNext } from "@/components/places/ExploreNext";
import { Facts } from "@/components/places/Facts";
import { GardenWalk } from "@/components/places/GardenWalk";
import { ContactBand } from "@/components/sections/ContactBand";
import { Later } from "@/components/ui/Later";

export const metadata: Metadata = {
  title: "Step garden",
  description: "Nine terraces of flowers rise beside the drive. A wide stone stair leads through them to a round pergola with a view over the lake to the mountains.",
  alternates: { canonical: "/step-garden" },
};
/** counted in the 3D model. Drafts until the client confirms them */
const FACTS = [
  { value: "36", name: "Steps", text: "Wide and low, with a landing after every four. Lines of light mark them in the dark." },
  { value: "9", name: "Terraces", text: "Each one has its own planting, so from the homes above the garden looks like bands of colour." },
  { value: "6", name: "Metres up", text: "From the lawn to the pergola. High enough to see over the trees to the lake." },
  { value: "1", name: "Bridge", text: "From the pergola a wooden bridge leads straight to the tower, without a step." },
];

export default function StepGardenPage() {
  return (
    <>
      <GardenWalk />
      <Later>
        <Facts title="A hill made of flowers" facts={FACTS} />
        <ExploreNext now="step-garden" />
        <ContactBand />
        <Footer />
      </Later>
    </>
  );
}
