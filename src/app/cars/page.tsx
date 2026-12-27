import type { Metadata } from "next";
import { CarHall } from "@/components/cars/CarHall";
import { Footer } from "@/components/layout/Footer";

export const metadata: Metadata = { title: "Five cars at your door", description: "Five cars, each in its own lit stone bay beside the entrance of the tower. Turn them and look at every side." };

export default function CarsPage() {
  return (
    <>
      <CarHall />
      <Footer />
    </>
  );
}
