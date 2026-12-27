import { Parallax } from "@/components/ui/Parallax";
import { RevealText } from "@/components/ui/Reveal";
import { BUILDERS } from "@/data/builders";

/** on a phone the portraits stand left and right in turn, on wider screens side by side at three heights */
const STEP = ["", "ml-auto md:ml-0 md:mt-[9vw]", "md:mt-[3.5vw]"];

/** The three people who built the tower: photo, name, what they did. */
export function Builders() {
  return (
    <section aria-label="The builders" className="shell overflow-clip bg-slate py-20 md:py-32">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-16">
        <RevealText as="h2" className="t-xl max-w-[14ch]">The people who built it</RevealText>
        <RevealText className="lead max-w-[40ch]">Three builders from three parts of the world led the work, from the first stone to the last lamp.</RevealText>
      </div>
      <ul className="mt-12 flex flex-col gap-16 md:mt-16 md:grid md:grid-cols-3 md:items-start md:gap-x-6 lg:gap-x-10">
        {BUILDERS.map((b, i) => (
          <li key={b.id} className={`w-[84%] md:w-auto ${STEP[i]}`}>
            <Parallax src={`/img/builders/${b.id}`} alt={b.alt} sizes="(max-width: 768px) 78vw, 30vw" className="aspect-[4/5] rounded-[22px]" depth={7} open />
            <RevealText as="h3" className="t-md mt-6">{b.name}</RevealText>
            <RevealText className="mt-1.5 text-[15px] text-lamp">{b.role}</RevealText>
            <RevealText className="text-[15px] text-mist">{b.from}</RevealText>
            <RevealText className="mt-4 max-w-[38ch]">{b.text}</RevealText>
          </li>
        ))}
      </ul>
    </section>
  );
}
