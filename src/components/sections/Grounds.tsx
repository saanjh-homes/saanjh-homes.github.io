import { RevealText } from "@/components/ui/Reveal";

/** Opens the part about the park around the tower. */
export function Grounds() {
  return (
    <section aria-label="Around the tower" className="shell relative bg-slate pb-16 pt-10 md:pb-24 md:pt-14">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between md:gap-16">
        <RevealText as="h2" className="t-xl">Step outside first</RevealText>
        <RevealText className="lead md:pb-1">The park belongs to forty homes and nobody else. Walk from the parking past the fountain, up the planted terraces and over to the pool.</RevealText>
      </div>
    </section>
  );
}
