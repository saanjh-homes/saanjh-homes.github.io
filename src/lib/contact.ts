"use client";
import type { HomeKey } from "@/data/floors";
import { createStore } from "./store";

type Ask = { home?: HomeKey; floor?: number; car?: string };
/** The contact form that opens over the page, and what the visitor was looking at when he opened it. */
export const contact = createStore<{ open: boolean; ask: Ask }>({ open: false, ask: {} });
export const askPrice = (ask: Ask = {}) => contact.set({ open: true, ask });
