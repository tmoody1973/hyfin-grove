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
