import { track } from "@vercel/analytics";
import { trackGa } from "./ga";

/**
 * Every custom event HYFIN sends to Vercel Web Analytics (decision 021), with its properties. One list, so names
 * don't drift. Web Analytics Plus allows 8 properties per event; values are strings, numbers or booleans, never
 * anything personal (no names, emails or search words).
 */
type Utm = { utm_source?: string; utm_campaign?: string };
type Listen = { show: string; from: string; app: boolean };
type Sponsor = { placement: string; line_item: string; advertiser: string };
type Gift = { plan: string; tier: string; frequency: "monthly" | "yearly" | "one-time" };
export type StorySource = "hyfin" | "npr" | "radio-milwaukee";

export type EventProps = {
  "Listen Start": Listen;
  "Listen 5 Min": Listen;
  "Listen 30 Min": Listen;
  /** Minutes actually played in one stretch, sent when it stops, the show changes or the page closes (decision 022). */
  "Listen End": Listen & { minutes: number };
  "Story Audio Play": { section: string };
  "Song Preview Play": { from: string };
  /** An Ad Manager spot rendered (decision 022); Ad Manager's own report remains the billing record. */
  "Sponsor Impression": Sponsor;
  "Sponsor Viewable": Sponsor;
  "Support Click": { from: string };
  "Donate Start": Gift;
  "Donation Complete": Gift & { amount: number | null } & Utm;
  "Newsletter Signup": { from: string; result: "new" | "already" | "resubscribe" } & Utm;
  "Story Read": { section: string; source: StorySource };
  "Song Link Click": { service: "spotify" | "apple-music"; from: string };
  "Ticket Click": { event: string; from: string };
  "Form Submitted": { form: string };
  "App Opened": { platform: "ios" | "android" | "desktop" };
};
export type EventName = keyof EventProps;

const READY_TRIES = 40; // x 250 ms: wait up to 10 s for Vercel's script

/**
 * In the browser, to Vercel and (on hyfin.org) GA4. Waits for Vercel's script to start (track() silently drops events sent before it has: <Analytics>
 * mounts a moment after the page, so an event at page load would be lost). Never throws.
 */
export function trackEvent<N extends EventName>(name: N, props: EventProps[N], tries = READY_TRIES): void {
  if (typeof window === "undefined") return;
  if (tries === READY_TRIES) trackGa(name, props); // decision 022: GA too, on hyfin.org; once, not on each retry
  if (!window.va) {
    if (tries > 0) setTimeout(() => trackEvent(name, props, tries - 1), 250);
    return;
  }
  try {
    track(name, props);
  } catch {
    /* blocked: nothing to do */
  }
}

/** Whose story: NPR's, Radio Milwaukee's (synced from CDS), or HYFIN's own. */
export const storySource = (source: string | null | undefined): StorySource =>
  source === "npr" ? "npr" : source === "cds" || source === "station" ? "radio-milwaukee" : "hyfin";
