import type { NextRequest } from "next/server";
import { calmReport, json, openMeteo, placeOfZone, round } from "@/lib/openMeteo";
import { GENEVA, fromOpenWeather, type Place, type Report } from "@/lib/weather";

/**
 * Weather for the visitor's city. The key stays on the server and the position is never stored.
 * With OPENWEATHER_API_KEY the site uses OpenWeather. Without a key it uses Open-Meteo, whose free service is for non-commercial use only:
 * fine for development, set the key before launch.
 */
const OWM = process.env.OPENWEATHER_URL ?? "https://api.openweathermap.org";

const num = (v: string | null | undefined, max: number) => {
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) && Math.abs(n) <= max ? n : null;
};
async function findPlace(req: NextRequest): Promise<Place> {
  const q = req.nextUrl.searchParams;
  const lat = num(q.get("lat"), 90);
  const lon = num(q.get("lon"), 180);
  if (lat !== null && lon !== null) return { city: null, lat: round(lat), lon: round(lon), offset: 0, from: "exact" };

  // hosts such as Vercel and Netlify tell the approximate city of the connection
  const h = req.headers;
  const vLat = num(h.get("x-vercel-ip-latitude"), 90);
  const vLon = num(h.get("x-vercel-ip-longitude"), 180);
  if (vLat !== null && vLon !== null) return { city: decodeURIComponent(h.get("x-vercel-ip-city") ?? "") || null, lat: round(vLat), lon: round(vLon), offset: 0, from: "network" };
  const nf = h.get("x-nf-geo");
  if (nf) {
    try {
      const g = JSON.parse(Buffer.from(nf, "base64").toString("utf8")) as { city?: string; latitude?: number; longitude?: number };
      if (typeof g.latitude === "number" && typeof g.longitude === "number") return { city: g.city ?? null, lat: round(g.latitude), lon: round(g.longitude), offset: 0, from: "network" };
    } catch {
      // not readable: go on with the time zone
    }
  }
  // on a local computer: the main city of the time zone
  return (await placeOfZone(q.get("tz"))) ?? GENEVA;
}

async function openWeather(p: Place, key: string): Promise<Report> {
  const d = await json<{ name?: string; timezone: number; weather: { id: number }[]; main: { temp: number }; wind?: { speed: number }; clouds?: { all: number }; rain?: { "1h"?: number } }>(`${OWM}/data/2.5/weather?lat=${p.lat}&lon=${p.lon}&units=metric&appid=${key}`);
  const clouds = (d.clouds?.all ?? 0) / 100;
  return { ...p, city: p.city ?? (d.name || null), offset: d.timezone / 3600, ...fromOpenWeather(d.weather[0]?.id ?? 800, clouds, d.rain?.["1h"] ?? 0), temp: Math.round(d.main.temp), wind: Math.round((d.wind?.speed ?? 2) * 3.6), clouds, live: true };
}

export async function GET(req: NextRequest) {
  const place = await findPlace(req);
  const headers = { "Cache-Control": "private, max-age=300" };
  try {
    const key = process.env.OPENWEATHER_API_KEY;
    return Response.json(key ? await openWeather(place, key) : await openMeteo(place), { headers });
  } catch (e) {
    console.error("weather:", e instanceof Error ? e.message : e);
    return Response.json(calmReport(), { headers: { "Cache-Control": "no-store" } });
  }
}
