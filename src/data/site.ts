/** Name, texts and prices are drafts until the client confirms them. */
export const SITE = {
  name: "Saanjh",
  place: "Lake Geneva, Switzerland",
  price: "Price on request, in US dollars",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
};

export const NAV = [
  { label: "Floors", href: "/#floors" },
  { label: "The home", href: "/residence" },
  { label: "Cars", href: "/cars" },
] as const;
