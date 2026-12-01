/**
 * The one address search engines may index (SEO essentials, 2026-12-01). Everything else that serves this site
 * (hyfin-grove.vercel.app, beta.hyfin.org, previews) answers with X-Robots-Tag: noindex, so copies never compete
 * with hyfin.org. Plain constants: next.config.ts imports this file, so no path aliases here.
 */
export const CANONICAL_HOST = "(www\\.)?hyfin\\.org"; // Next anchors it: ^(www\.)?hyfin\.org$

export const NOINDEX_OFF_DOMAIN = {
  source: "/:path*",
  missing: [{ type: "host" as const, value: CANONICAL_HOST }],
  headers: [{ key: "X-Robots-Tag", value: "noindex" }],
};

const CANONICAL = new RegExp(`^${CANONICAL_HOST}$`, "i");

/** True only on the real site, hyfin.org or www.hyfin.org (the same rule as the noindex header). */
export const isCanonicalHost = (hostname: string): boolean => CANONICAL.test(hostname);

/**
 * Google Analytics 4: the hyfin.org web stream in property 304846646, the same one the WordPress site used, so
 * history continues through the switch (GA migration plan, 2026-12-01). Public by design: it ships in the page.
 */
export const GA4_MEASUREMENT_ID = "G-73WVCRFR02";
