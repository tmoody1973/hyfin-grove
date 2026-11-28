import { track } from "@vercel/analytics";

/**
 * Every custom event HYFIN sends to Vercel Web Analytics (decision 021), with its properties. One list, so names
 * don't drift. Web Analytics Plus allows 8 properties per event; values are strings, numbers or booleans, never
 * anything personal (no names, emails or search words).
 */
type Utm = { utm_source?: string; utm_campaign?: string };
type Listen = { show: string; from: string; app: boolean };
type Gift = { plan: string; tier: string; frequency: "monthly" | "yearly" | "one-time" };
export type StorySource = "hyfin" | "npr" | "radio-milwaukee";

export type EventProps = {
  "Listen Start": Listen;
  "Listen 5 Min": Listen;
  "Listen 30 Min": Listen;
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
 * In the browser. Waits for Vercel's script to start (track() silently drops events sent before it has: <Analytics>
 * mounts a moment after the page, so an event at page load would be lost). Never throws.
 */
export function trackEvent<N extends EventName>(name: N, props: EventProps[N], tries = READY_TRIES): void {
  if (typeof window === "undefined") return;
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
