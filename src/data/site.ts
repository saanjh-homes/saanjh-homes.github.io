import { EXPLORE, placeLink } from "./explore";

/** Name and texts are drafts until the client confirms them. */
export const SITE = {
  name: "Saanjh",
  place: "Lake Geneva, Switzerland",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  /** company behind the site, for the legal pages: "Name, street, town". Empty = the sentence is left out */
  company: "",
  /** shown on the legal pages. Change it together with their text */
  legalDate: "28 December 2026",
};
/** no prices on the site for now: this opens the contact form instead */
export const PRICE = "Contact us for pricing";

export const NAV = [
  { label: "Homes", href: "/homes" },
  { label: "Floors", href: "/#floors" },
  /** opens the list of places in data/explore.ts */
  { label: "Explore", href: null },
  { label: "About us", href: "/about" },
] as const;
/** the one way to reach us: the button in the menu, on every page */
export const CONTACT = { label: "Contact us", href: "/contact" } as const;

export const FOOTER = [
  { title: "The tower", links: [{ label: "Choose a floor", href: "/#floors" }, { label: "The eight homes", href: "/homes" }, { label: "Walk through a home", href: "/residence" }] },
  { title: "Explore", links: EXPLORE.map((p) => ({ label: p.name, href: placeLink(p.key) })) },
  { title: "Saanjh", links: [{ label: "About us", href: "/about" }, CONTACT] },
  { title: "Legal", links: [{ label: "Terms and conditions", href: "/terms" }, { label: "Privacy policy", href: "/privacy" }] },
];
