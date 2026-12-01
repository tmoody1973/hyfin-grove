"use client";

import Script from "next/script";
import { useSyncExternalStore } from "react";
import { GA4_MEASUREMENT_ID, isCanonicalHost } from "@/lib/seoHosts";

const noSubscribe = () => () => {};

/**
 * GA4 (GA migration plan, step A), on hyfin.org only: checked in the browser, so it starts the moment DNS points
 * here, and vercel.app, beta and previews never send test traffic to the property. Page views on in-site
 * navigation come from GA4's "browser history events" setting (Enhanced measurement).
 *
 * Google's own gtag.js snippet via next/script, not @next/third-parties: that package declares
 * `interface Window { [key: string]: any }` globally, which turns every window type (jsdom's included) into `any`.
 */
export function GoogleAnalyticsTag() {
  const onHyfin = useSyncExternalStore(noSubscribe, () => isCanonicalHost(window.location.hostname), () => false);
  if (!onHyfin) return null;
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA4_MEASUREMENT_ID}`} strategy="afterInteractive" />
      <Script id="ga4-config" strategy="afterInteractive">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA4_MEASUREMENT_ID}');`}
      </Script>
    </>
  );
}
