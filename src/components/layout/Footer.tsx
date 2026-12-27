import { NAV, SITE } from "@/data/site";
import { Mark } from "@/components/ui/Mark";
import { PageLink } from "./Curtain";

export function Footer() {
  return (
    <footer className="shell bg-deep pb-10 pt-16 md:pt-20">
      <div className="flex flex-col gap-10 md:flex-row md:items-start md:justify-between">
        <div className="flex items-center gap-4">
          <Mark size={42} className="text-lamp" />
          <div>
            <p className="t-lg font-display">{SITE.name}</p>
            <p className="mt-2 text-mist">{SITE.place}</p>
          </div>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-8 gap-y-1">
          {[...NAV, { label: "Book a visit", href: "/visit" }].map((n) => (
            <PageLink key={n.href} href={n.href} className="link nav-link">{n.label}</PageLink>
          ))}
        </nav>
      </div>
      <div className="mt-14 flex flex-col gap-2 border-t border-line pt-6 text-[14px] text-mist md:flex-row md:justify-between md:gap-10">
        <p className="max-w-[70ch]">All pictures are computer images. The finished building and gardens can look different. {SITE.price}.</p>
        <p className="shrink-0">Weather data from Open-Meteo and OpenWeather</p>
      </div>
    </footer>
  );
}
