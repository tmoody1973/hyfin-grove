"use client";

import { Analytics } from "@vercel/analytics/next";
import { useEffect } from "react";
import { clickEvent } from "@/lib/analytics/clicks";
import { trackEvent, type EventProps } from "@/lib/analytics/events";
import { cleanAnalyticsUrl } from "@/lib/analytics/url";
import { rememberUtm } from "@/lib/analytics/utm";
import { isStandalone } from "@/lib/mobile/standalone";

const APP_OPENED = "hyfin:app-opened";

const platform = (): EventProps["App Opened"]["platform"] =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ? "ios" : /Android/.test(navigator.userAgent) ? "android" : "desktop";

/** Where on the page a link sits: a data-track-from label, else the header, footer or the phone's menu sheet. */
const region = (a: Element): string | null =>
  a.closest<HTMLElement>("[data-track-from]")?.dataset.trackFrom ?? (a.closest("header") ? "header" : a.closest("footer") ? "footer" : a.closest('[role="dialog"]') ? "menu" : null);

/**
 * Vercel Web Analytics for the public site (decision 021): page views (staff pages dropped, search text stripped,
 * utm_ tags kept), this visit's campaign tags, App Opened once per visit, and the link clicks that are events
 * (Support, Spotify/Apple Music, tickets), worked out from the links themselves.
 */
export function SiteAnalytics() {
  useEffect(() => {
    rememberUtm(window.location.search);
    try {
      if (isStandalone() && !sessionStorage.getItem(APP_OPENED)) {
        sessionStorage.setItem(APP_OPENED, "1");
        trackEvent("App Opened", { platform: platform() });
      }
    } catch {
      /* storage off */
    }
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>("a[href]");
      if (!a) return;
      const ev = clickEvent({ href: a.href, origin: window.location.origin, page: window.location.pathname, from: region(a), ticket: a.dataset.ticket ?? null });
      if (ev) trackEvent(ev.name, ev.props);
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);

  return (
    <Analytics
      beforeSend={(event) => {
        const url = cleanAnalyticsUrl(event.url);
        return url ? { ...event, url } : null;
      }}
    />
  );
}
