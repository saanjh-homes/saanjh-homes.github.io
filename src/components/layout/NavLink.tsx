"use client";
import type { ComponentProps } from "react";
import { openAt, usePath } from "@/lib/path";
import { PageLink } from "./Curtain";

/** A link that knows whether its page is open now. How that looks stands in globals.css ([aria-current]) */
export function NavLink(props: ComponentProps<typeof PageLink>) {
  return <PageLink aria-current={openAt(usePath(), props.href)} {...props} />;
}
