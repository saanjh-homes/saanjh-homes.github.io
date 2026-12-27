"use client";
import { useQuery } from "@/lib/query";
import { RequestForm } from "./RequestForm";

/** The visit form, filled in with the floor or the car from the address. */
export function VisitRequest() {
  const floor = Number(useQuery("floor") ?? 0);
  const car = useQuery("car") ?? undefined;
  return <RequestForm key={`${floor}${car}`} topic="visit" floor={floor} car={car} />;
}
