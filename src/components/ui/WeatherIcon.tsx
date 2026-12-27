import type { Kind } from "@/lib/weather";

export type IconKind = Kind | "moon" | "dawn" | "dusk";
const CLOUD = "M7 14.5h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 5.8a4.4 4.4 0 0 0 1 8.7Z";
const RAYS = "M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8";
const BOLT = "M12.6 11.6l-2.5 4.4h3.4L11.3 21";

/** Thin line icons. With `live` they move a little: the rays turn, drops fall, clouds drift. */
export function WeatherIcon({ kind, size = 22, live = false }: { kind: IconKind; size?: number; live?: boolean }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" className={`wx shrink-0 ${live ? "wx-live" : ""}`}>
      {kind === "clear" && (<><circle cx="12" cy="12" r="4" /><path className="wx-turn" d={RAYS} /></>)}
      {kind === "moon" && <path className="wx-sway" d="M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1Z" />}
      {kind === "dawn" && (<><path d="M2.5 18.5h19" /><path className="wx-up" d="M6.8 18.5a5.2 5.2 0 0 1 10.4 0M12 6v3.4M4.4 10.9l1.9 1.9M19.6 10.9l-1.9 1.9M9.8 7.4 12 5.2l2.2 2.2" /></>)}
      {kind === "dusk" && (<><path d="M2.5 18.5h19" /><path className="wx-down" d="M6.8 18.5a5.2 5.2 0 0 1 10.4 0M12 5.2v3.6M4.4 10.9l1.9 1.9M19.6 10.9l-1.9 1.9M9.8 7l2.2 2.2L14.2 7" /></>)}
      {kind === "cloudy" && <path className="wx-drift" d="M7 18.5h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9.8a4.4 4.4 0 0 0 1 8.7Z" />}
      {(kind === "rain" || kind === "storm" || kind === "lightning") && <path d={CLOUD} />}
      {kind === "rain" && <path className="wx-fall" d="M8.5 17.2l-1 3M12.5 17.2l-1 3M16.5 17.2l-1 3" />}
      {kind === "storm" && (<><path className="wx-fall" d="M7.6 17.2l-1 3M17 17.2l-1 3" /><path className="wx-bolt" d={BOLT} /></>)}
      {kind === "lightning" && <path className="wx-bolt" d={BOLT} />}
      {kind === "snow" && <path className="wx-turn" d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.7 4.6 12 6.6l2.3-2M9.7 19.4l2.3-2 2.3 2" />}
      {kind === "fog" && (<><path className="wx-slide" d="M4 8h13M4 16h11" /><path className="wx-slide wx-back" d="M7 12h13" /></>)}
    </svg>
  );
}
