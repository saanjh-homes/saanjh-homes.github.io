export type Kind = "clear" | "cloudy" | "rain" | "storm" | "lightning" | "snow" | "fog";

export type Place = {
  /** null when the browser gave a position without a name */
  city: string | null;
  lat: number;
  lon: number;
  /** hours from UTC */
  offset: number;
  /** how the place was found */
  from: "exact" | "network" | "timezone" | "default";
};

export type Report = Place & {
  kind: Kind;
  label: string;
  /** degrees Celsius, null when the service did not answer */
  temp: number | null;
  /** km/h */
  wind: number;
  /** 0 to 1 */
  clouds: number;
  /** how strong the rain or snow is, 0 to 1 */
  power: number;
  live: boolean;
};

export const GENEVA: Place = { city: "Geneva", lat: 46.204, lon: 6.143, offset: 1, from: "default" };

export const CALM: Report = { ...GENEVA, kind: "clear", label: "Clear", temp: null, wind: 8, clouds: 0.1, power: 0, live: false };

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

type Sky = Pick<Report, "kind" | "label" | "power">;

/** OpenWeather codes. 210 to 221 are thunderstorms that name no rain: the "lightning only" look needs that. */
export function fromOpenWeather(id: number, clouds: number, rainPerHour: number): Sky {
  if (id >= 210 && id <= 221) return rainPerHour > 0.1 ? { kind: "storm", label: "Thunderstorm", power: 0.8 } : { kind: "lightning", label: "Lightning", power: 0 };
  if (id < 300) return { kind: "storm", label: "Thunderstorm", power: id === 202 || id === 232 ? 1 : 0.8 };
  if (id < 400) return { kind: "rain", label: "Drizzle", power: 0.35 };
  if (id === 500 || id === 520) return { kind: "rain", label: "Light rain", power: 0.55 };
  if (id < 600) return { kind: "rain", label: id >= 502 && id <= 504 ? "Heavy rain" : "Rain", power: clamp(0.6 + rainPerHour / 12) };
  if (id < 700) return { kind: "snow", label: id === 600 ? "Light snow" : "Snow", power: id === 600 ? 0.55 : 0.9 };
  if (id < 800) return { kind: "fog", label: id === 701 ? "Mist" : id === 741 ? "Fog" : "Haze", power: 0 };
  return clouds > 0.55 ? { kind: "cloudy", label: "Cloudy", power: 0 } : { kind: "clear", label: clouds > 0.2 ? "Mostly clear" : "Clear", power: 0 };
}

/** Open-Meteo (WMO) codes. Code 95 does not say whether it rains, so the rain amount decides. */
export function fromWmo(code: number, clouds: number, rain: number): Sky {
  if (code >= 95) return rain > 0.05 || code > 95 ? { kind: "storm", label: "Thunderstorm", power: 0.9 } : { kind: "lightning", label: "Lightning", power: 0 };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { kind: "snow", label: code === 71 || code === 85 ? "Light snow" : "Snow", power: code === 71 || code === 85 ? 0.55 : 0.9 };
  if (code >= 51 && code <= 57) return { kind: "rain", label: "Drizzle", power: 0.35 };
  if (code === 61 || code === 80) return { kind: "rain", label: "Light rain", power: 0.55 };
  if (code >= 61 && code <= 82) return { kind: "rain", label: code === 65 || code === 82 ? "Heavy rain" : "Rain", power: code === 65 || code === 82 ? 1 : 0.75 };
  if (code === 45 || code === 48) return { kind: "fog", label: "Fog", power: 0 };
  return code === 3 || clouds > 0.7 ? { kind: "cloudy", label: "Cloudy", power: 0 } : { kind: "clear", label: code === 0 ? "Clear" : "Mostly clear", power: 0 };
}
