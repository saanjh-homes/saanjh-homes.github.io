import { COUNTRIES } from "@/data/countries";

/** what the visitor writes to us about */
export type Topic = "price" | "visit" | "contact";
export type RequestInput = { topic: Topic; name: string; email: string; country: string; city: string; phone: string; home: string; message: string; /** hidden field, only robots fill it in */ website?: string };
export type RequestErrors = Partial<Record<"name" | "email" | "country" | "city" | "message", string>>;

const cut = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const TOPICS: Topic[] = ["price", "visit", "contact"];

/** The same check runs in the browser and on the server. */
export function checkRequest(v: Partial<RequestInput>): { data: RequestInput | null; errors: RequestErrors } {
  const d: RequestInput = { topic: TOPICS.find((t) => t === v.topic) ?? "contact", name: cut(v.name, 120), email: cut(v.email, 200), country: COUNTRIES.find((c) => c === v.country) ?? "", city: cut(v.city, 90), phone: cut(v.phone, 40), home: cut(v.home, 60), message: cut(v.message, 2000) };
  const errors: RequestErrors = {};
  if (d.name.length < 2) errors.name = "Please write your name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email)) errors.email = "Please write an email address like name@example.com.";
  // buyers write from all over the world: without the place we do not know at what hour to call and who can answer
  if (!d.country) errors.country = "Please choose your country.";
  if (d.city.length < 2) errors.city = "Please write your city.";
  if (d.topic === "contact" && d.message.length < 2) errors.message = "Please write a short message.";
  return { data: Object.keys(errors).length ? null : d, errors };
}
