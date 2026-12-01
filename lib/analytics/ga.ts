import { isCanonicalHost } from "@/lib/seoHosts";
import type { EventName, EventProps } from "./events";

/**
 * The GA4 side of HYFIN's events (decision 022): the same events Vercel gets, sent to property 304846646
 * (G-73WVCRFR02) on hyfin.org only. Same privacy rule as decision 021: nothing personal, no search words.
 */
type Params = Record<string, string | number | boolean>;

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

/** "Listen 5 Min" → "listen_5_min": GA's naming style. */
export const gaEventName = (name: string): string => name.toLowerCase().replace(/\s+/g, "_");

/**
 * Vercel's properties as GA parameters. utm_ tags are dropped (GA reads the campaign from the page address itself);
 * a donation's amount becomes `value` + `currency`, so GA totals it as revenue; a ticket's `event` goes as `ticket`.
 */
export function gaParams<N extends EventName>(name: N, props: EventProps[N]): Params {
  const entries = Object.entries(props).flatMap(([k, v]): Array<[string, string | number | boolean]> => {
    if (k.startsWith("utm_") || v === null || v === undefined) return [];
    if (name === "Donation Complete" && k === "amount") return [["value", v], ["currency", "USD"]];
    return [[k === "event" ? "ticket" : k, v]];
  });
  return Object.fromEntries(entries);
}

/** A page's section (GA's content group) and, on a show page, its show: audience by section and by show. */
export function pageGroup(path: string): { content_group: string; show?: string } {
  const [top = "home", second] = path.split("/").filter(Boolean);
  const content_group = top.charAt(0).toUpperCase() + top.slice(1);
  return top === "shows" && second ? { content_group, show: second } : { content_group };
}

const READY_TRIES = 40; // x 250 ms: wait up to 10 s for the GA snippet (GoogleAnalyticsTag) to define gtag

/** In the browser, on hyfin.org only. Waits for gtag to exist (events sent earlier would have no destination). Never throws. */
export function sendGa(name: string, params: Params, tries = READY_TRIES): void {
  if (typeof window === "undefined" || !isCanonicalHost(window.location.hostname)) return;
  if (!window.gtag) {
    if (tries > 0) setTimeout(() => sendGa(name, params, tries - 1), 250);
    return;
  }
  try {
    window.gtag("event", name, params);
  } catch {
    /* blocked: nothing to do */
  }
}

/** One HYFIN event to GA only: for the conversions Vercel records on the server (newsletter, forms). */
export function trackGa<N extends EventName>(name: N, props: EventProps[N]): void {
  sendGa(gaEventName(name), gaParams(name, props));
}
