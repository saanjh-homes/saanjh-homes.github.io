import { RevealText } from "@/components/ui/Reveal";

export type Fact = { value: string; name: string; text: string };

/** Short facts under a walk: large numbers, one line each. */
export function Facts({ title, facts }: { title: string; facts: Fact[] }) {
  return (
    <section aria-label={title} className="shell bg-slate py-20 md:py-32">
      <RevealText as="h2" className="t-xl max-w-[20ch]">{title}</RevealText>
      <dl className="mt-10 border-t border-stone/12 md:mt-14">
        {facts.map((f) => (
          <div key={f.name} className="grid items-baseline gap-x-10 gap-y-1 border-b border-stone/12 py-6 md:grid-cols-[5.5rem_1fr_1.35fr] md:py-8">
            <dt className="order-2 text-[18px] font-semibold md:text-[20px]">{f.name}</dt>
            <dd aria-hidden="true" className="order-1 font-display text-[44px] leading-none text-lamp md:text-[56px]">{f.value}</dd>
            <dd className="order-3 max-w-[46ch] text-stone/85">{f.text}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
