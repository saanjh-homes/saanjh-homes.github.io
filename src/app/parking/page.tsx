import type { Metadata } from "next";
import { Footer } from "@/components/layout/Footer";
import { ExploreNext } from "@/components/places/ExploreNext";
import { Facts } from "@/components/places/Facts";
import { ParkingWalk } from "@/components/places/ParkingWalk";
import { ContactBand } from "@/components/sections/ContactBand";
import { Later } from "@/components/ui/Later";

export const metadata: Metadata = {
  title: "Parking",
  description: "Three levels of parking under the garden of the tower: forty places on each, a charger at every place, and two glass lifts for the cars.",
  alternates: { canonical: "/parking" },
};
/** drafts until the client confirms them, like the numbers in data/explore.ts */
const FACTS = [
  { value: "120", name: "Places", text: "Forty on each level. Every home has three of its own, side by side." },
  { value: "120", name: "Chargers", text: "One at every place, ready before you need it. Your car is full in the morning." },
  { value: "2", name: "Car lifts", text: "Glass on all sides and wide enough for the largest car. No ramps, no tight corners." },
  { value: "3", name: "Lobbies", text: "One on every level. From there the lift goes straight to your own door." },
];

export default function ParkingPage() {
  return (
    <>
      <ParkingWalk />
      <Later>
        <Facts title="Quiet, dry and lit at every hour" facts={FACTS} />
        <ExploreNext now="parking" />
        <ContactBand />
        <Footer />
      </Later>
    </>
  );
}
