import type { Metadata } from "next";
import { Footer } from "@/components/layout/Footer";
import { ExploreNext } from "@/components/places/ExploreNext";
import { Facts } from "@/components/places/Facts";
import { GymWalk } from "@/components/places/GymWalk";
import { ContactBand } from "@/components/sections/ContactBand";
import { Later } from "@/components/ui/Later";

export const metadata: Metadata = {
  title: "Gym",
  description: "The gym of the tower lies on the garden side of the ground floor: treadmills, cross trainers, bikes and rowing machines, lockers, a wall of mirrors, and glass from one end to the other.",
  alternates: { canonical: "/gym" },
};
/** counted in the 3D model. Drafts until the client confirms them */
const FACTS = [
  { value: "18", name: "Metres of glass", text: "The whole long side looks into the garden. In the afternoon the sun reaches the mirrors." },
  { value: "9", name: "Machines at the window", text: "Three treadmills, two cross trainers, two bikes and two rowing machines, all with a view of the trees." },
  { value: "30", name: "Weights", text: "From light to heavy, always on their shelves, with two benches and a cable station beside them." },
  { value: "16", name: "Lockers", text: "Along the end wall, with fresh towels and a leather seat between them." },
  { value: "24", name: "Hours", text: "Open day and night, only for the people who live here and their guests." },
];

export default function GymPage() {
  return (
    <>
      <GymWalk />
      <Later>
        <Facts title="Everything you need, under the same roof" facts={FACTS} />
        <ExploreNext now="gym" />
        <ContactBand />
        <Footer />
      </Later>
    </>
  );
}
