import { FOOTER, SITE } from "@/data/site";
import { Mark } from "@/components/ui/Mark";
import { PriceButton } from "@/components/contact/PriceButton";
import { PageLink } from "./Curtain";
import { Year } from "./Year";

export function Footer() {
  return (
    <footer className="shell relative bg-deep pb-10 pt-16 md:pt-20">
      <div className="grid gap-12 lg:grid-cols-[1.1fr_2fr] lg:gap-16">
        <div className="flex flex-col items-start gap-6">
          <div className="flex items-center gap-4">
            <Mark size={42} className="text-lamp" />
            <div>
              <p className="t-lg font-display">{SITE.name}</p>
              <p className="mt-1.5 text-mist">{SITE.place}</p>
            </div>
          </div>
          <PriceButton className="ghost" />
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-8 gap-y-9 sm:grid-cols-3">
          {FOOTER.map((g) => (
            <div key={g.title}>
              <h2 className="font-sans text-[14px] font-semibold text-mist">{g.title}</h2>
              <ul className="mt-2">
                {g.links.map((l) => (
                  <li key={l.href}><PageLink href={l.href} className="link nav-link text-[15px]">{l.label}</PageLink></li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <div className="mt-12 flex flex-col gap-2 border-t border-line pt-6 text-[14px] text-mist xl:flex-row xl:justify-between xl:gap-10">
        <p className="max-w-[70ch]">All pictures are computer images. The finished building and gardens can look different.</p>
        <p className="shrink-0">Weather data from Open-Meteo and OpenWeather</p>
        <p className="shrink-0 text-stone max-xl:mt-3 xl:order-first">&copy; <Year built={new Date().getFullYear()} /> {SITE.name}</p>
      </div>
    </footer>
  );
}
