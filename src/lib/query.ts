"use client";
import { useSyncExternalStore } from "react";

const listen = (cb: () => void) => {
  window.addEventListener("popstate", cb);
  return () => window.removeEventListener("popstate", cb);
};
export const readQuery = (name: string) => new URLSearchParams(window.location.search).get(name);

/** One value of the address, without giving up the ready-made page: the server version is drawn first, then the asked part opens. */
export const useQuery = (name: string) => useSyncExternalStore(listen, () => readQuery(name), () => null);
