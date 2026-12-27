import { CALM, GENEVA, fromWmo, type Place, type Report } from "@/lib/weather";

/** Open-Meteo. The server route uses it, and on GitHub Pages (no server) the browser asks it directly. */
const METEO = process.env.OPEN_METEO_URL ?? "https://api.open-meteo.com";
const GEO = process.env.OPEN_METEO_GEO_URL ?? "https://geocoding-api.open-meteo.com";
const TEN_MINUTES = { next: { revalidate: 600 } };

/** about 1 km: exact enough for weather, and better for privacy */
export const round = (n: number) => Math.round(n * 100) / 100;

export async function json<T>(url: string): Promise<T> {
  const r = await fetch(url, { ...TEN_MINUTES, signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`);
  return r.json() as Promise<T>;
}

const ALIAS: Record<string, string> = { Calcutta: "Kolkata", Saigon: "Ho Chi Minh City", Katmandu: "Kathmandu", Rangoon: "Yangon", Kiev: "Kyiv" };

/** hours from UTC in Geneva today, summer time included */
const genevaOffset = () => {
  const name = new Intl.DateTimeFormat("en", { timeZone: "Europe/Zurich", timeZoneName: "shortOffset" }).formatToParts(new Date()).find((p) => p.type === "timeZoneName")?.value;
  return Number(name?.replace("GMT", "")) || 1;
};

/** the main city of a time zone, null when it is not found */
export async function placeOfZone(tz: string | null): Promise<Place | null> {
  if (!tz || !/^[A-Za-z_+\-/0-9]{3,64}$/.test(tz) || !tz.includes("/")) return null;
  const raw = tz.split("/").pop()!.replace(/_/g, " ");
  const name = ALIAS[raw] ?? raw;
  try {
    const g = await json<{ results?: { name: string; latitude: number; longitude: number }[] }>(`${GEO}/v1/search?name=${encodeURIComponent(name)}&count=1&language=en&format=json`);
    const c = g.results?.[0];
    if (c) return { city: c.name, lat: round(c.latitude), lon: round(c.longitude), offset: 0, from: "timezone" };
  } catch {
    // go on with Geneva
  }
  return null;
}

export async function openMeteo(p: Place): Promise<Report> {
  const d = await json<{ utc_offset_seconds: number; current: { temperature_2m: number; weather_code: number; wind_speed_10m: number; cloud_cover: number; precipitation: number } }>(`${METEO}/v1/forecast?latitude=${p.lat}&longitude=${p.lon}&current=temperature_2m,weather_code,wind_speed_10m,cloud_cover,precipitation&timezone=auto`);
  const c = d.current;
  const clouds = c.cloud_cover / 100;
  return { ...p, offset: d.utc_offset_seconds / 3600, ...fromWmo(c.weather_code, clouds, c.precipitation), temp: Math.round(c.temperature_2m), wind: Math.round(c.wind_speed_10m), clouds, live: true };
}

/** the page stays usable without an answer: it shows the place and the time, and a clear sky */
export const calmReport = (): Report => ({ ...CALM, offset: genevaOffset(), live: false });

/** For the version without a server: the same answer as /api/weather, from the browser. */
export async function browserReport(q: URLSearchParams): Promise<Report> {
  try {
    const lat = q.get("lat"), lon = q.get("lon");
    const place: Place = lat && lon ? { city: null, lat: Number(lat), lon: Number(lon), offset: 0, from: "exact" } : ((await placeOfZone(q.get("tz"))) ?? GENEVA);
    return await openMeteo(place);
  } catch {
    return calmReport();
  }
}
