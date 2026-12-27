"use client";
import { useSyncExternalStore } from "react";

/** A very small store: only the parts of the page that read a value draw again when it changes. */
export function createStore<T extends object>(initial: T) {
  let state = initial;
  const subs = new Set<() => void>();
  const get = () => state;
  const set = (next: Partial<T>) => {
    if ((Object.keys(next) as (keyof T)[]).every((k) => Object.is(state[k], next[k]))) return;
    state = { ...state, ...next };
    subs.forEach((s) => s());
  };
  const subscribe = (s: () => void) => {
    subs.add(s);
    return () => void subs.delete(s);
  };
  const use = <R,>(pick: (s: T) => R): R => useSyncExternalStore(subscribe, () => pick(state), () => pick(initial));
  return { get, set, subscribe, use };
}
