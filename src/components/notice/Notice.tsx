import type { ReactNode } from "react";
import { Mark } from "@/components/ui/Mark";
import { SITE } from "@/data/site";
import { file } from "@/lib/file";

/** the same names as in lib/pictures.ts, which a page made on the server cannot call */
const tower = (w: number) => file(`/img/tower/sunset-tall-${w}.avif`);

/** A message in place of the page: what is missing and how to turn it on. It must also work without any script, so nothing here moves or waits. */
export function Notice({ id, title, lead, how, steps, small, children }: { id: string; title: string; lead: string; how: string; /** a list with numbers, or any other block */ steps: string[] | ReactNode; small?: string; children: ReactNode }) {
  return (
    <div className="grid min-h-full max-md:grid-rows-[auto_1fr] md:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
      <div className="relative h-[21svh] min-h-[120px] overflow-hidden md:order-2 md:h-auto">
        {/* eslint-disable-next-line @next/next/no-img-element -- next/image would ask every visitor for this picture in advance */}
        <img src={tower(800)} srcSet={[480, 800, 1440].map((w) => `${tower(w)} ${w}w`).join(", ")} sizes="(min-width: 768px) 60vh, 100vw" alt="" loading="lazy" className="absolute inset-0 size-full object-cover object-[50%_3%] md:object-[50%_0%]" />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-deep to-transparent to-45% md:bg-gradient-to-r md:to-30%" />
      </div>
      <div className="flex flex-col shell pb-8 pt-4 md:min-h-dvh md:py-9">
        <p className="flex items-center gap-2.5 max-md:hidden">
          <Mark />
          <span className="font-display text-[25px] leading-none">{SITE.name}</span>
        </p>
        <div className="my-auto max-w-[56ch] md:py-8">
          <h2 id={id} className="t-xl">{title}</h2>
          <p className="mt-4 text-[17px] text-mist">{lead}</p>
          <h3 className="mt-7 t-md font-normal text-lamp">{how}</h3>
          <div className="mt-3 text-[16px]">
            {Array.isArray(steps) ? (
              <ol className="space-y-2.5">
                {steps.map((s, i) => (
                  <li key={s} className="grid grid-cols-[1.6rem_1fr]">
                    <span aria-hidden="true" className="font-display text-lamp">{i + 1}</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ol>
            ) : (
              steps
            )}
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-3">{children}</div>
          {small && <p className="mt-6 text-[15px] text-mist">{small}</p>}
        </div>
      </div>
    </div>
  );
}

export const SECOND = "inline-flex min-h-[50px] items-center rounded-full px-6 font-semibold shadow-[inset_0_0_0_1.5px_var(--color-line)] transition-colors duration-300 hover:text-lamp";
