# Plan: move Google Analytics from the WordPress hyfin.org to the new site

**Status:** draft for Tarik, 2026-12-01 (switch day). Step A is time-sensitive.

## What WordPress runs today
Read from the live hyfin.org page and its Tag Manager container's published code (`gtm.js?id=GTM-TPSH7V4`), 2026-12-01:

| Tag | ID | How it loads | What it does |
|---|---|---|---|
| Google Analytics 4 | `G-73WVCRFR02` | directly (`gtag('config', 'G-73WVCRFR02')`) | page views, plus GA4's automatic measurements |
| Google Tag Manager | `GTM-TPSH7V4` | directly | a container for the tags below |
| GA4 events (in GTM) | same `G-73WVCRFR02` | GTM, on click triggers | events named `play` and `support` |
| Meta (Facebook) pixel | `1904886282860331` | on the page and in GTM | ad audiences and conversions |
| TikTok pixel | (in GTM) | GTM custom HTML | ad audiences |
| Google Ads remarketing + conversion linker | account `964920380` | GTM | ad audiences, ad-click attribution |
| Chartbeat | (account not read) | directly, with headline testing | real-time newsroom dashboard |

The new site has none of these. It has Vercel Web Analytics (decision 021).

## Why it matters today
GA4 history lives in the **property**, not in WordPress. If the new site sends to the **same measurement ID**, the hyfin.org data stream simply continues: same property, same reports, years of history intact.

If hyfin.org switches without the tag, GA4 records **nothing from that moment** until it's added. A gap can't be backfilled.

## Plan
### A. Before or at the switch (today): GA4 continuity
- Add `G-73WVCRFR02` with Next's official `GoogleAnalytics` component (`@next/third-parties/google`, per Next 16's third-party guide).
- It loads **only when the address is hyfin.org or www.hyfin.org,** checked in the browser. So vercel.app, beta and previews never pollute the property, and it starts the minute DNS points here, with no redeploy needed.
- **Page views on in-site navigation:** GA4's "page changes based on browser history events" setting (under Enhanced measurement, on by default) counts each page change on this site, which moves between pages without full reloads. Check it's on: GA4 → Admin → Data streams → hyfin.org → Enhanced measurement.
- **Add an annotation in GA4** for 2026-12-01: "hyfin.org moved from WordPress to the new site". Page addresses changed (`/2024/04/07/slug` became `/music/slug`), so per-page comparisons across the switch need it.
- **Cost:** one small script and GA's cookies on hyfin.org, as WordPress already had. It's covered by the same privacy policy (radiomilwaukee.org).

### B. Within a week: decide Tag Manager and the ad pixels (needs marketing / underwriting)
The Meta, TikTok and Google Ads tags only matter if someone runs ads against those audiences. Ask:
1. Who uses the Meta pixel `1904886282860331`, the TikTok pixel and Google Ads `964920380`? Are campaigns running?
2. Who has access to `GTM-TPSH7V4`?

- **If they're used: load `GTM-TPSH7V4` on hyfin.org only.** Rebuild its two GA4 event triggers (`play`, `support`). They watch WordPress page elements that no longer exist, so they would silently stop. They'll listen instead for data-layer events the new site sends: `listen_start`, `support_click`.
- **If they're not used: leave GTM and the pixels off.** It's faster, more private and simpler. Record that in a decision note.

### C. Within two weeks: one event list, two destinations
- **Send each event to GA4 as well:** the 12 Vercel events (decision 021) go through one `trackEvent` call, which also sends a GA4 event.
  - **Naming:** GA4 style names: `listen_start`, `listen_5_min`, `listen_30_min`, `support_click`, `donate_start`, `donation_complete` (with `value` and `currency: "USD"`), `newsletter_signup`, `story_read`, `song_link_click`, `ticket_click`, `form_submitted`, `app_opened`.
- **Mark key events in GA4** (its name for conversions): `newsletter_signup` and `donation_complete`.
- **Group pages by section:** send `content_group` (Music, Culture, Milwaukee, Show, Event, Listen) with each page view.
- **Link Search Console to GA4,** for organic queries next to engagement.
- **Never send personal data:** no emails, names or search words. Same rule as the Vercel events.

### D. Chartbeat (needs the newsroom)
- Ask whether Radio Milwaukee still uses Chartbeat for HYFIN.
- **If yes:** add its script with the same account and domain `hyfin.org`. The account number is in Chartbeat's settings, or in the WordPress plugin's settings.
- **If no:** drop it.

## Verify
- **GA4 Realtime and DebugView:** visits from hyfin.org appear. One `page_view` per page, including in-site navigation, with no doubles.
- **Google Tag Assistant:** the tag fires on hyfin.org, and not on hyfin-grove.vercel.app or beta.hyfin.org.
- **After C:** a test listen and a test newsletter signup each show their event in DebugView. A test donation is skipped (it's real money); check its first real one instead.

## Needs from Tarik
- **Today:** confirm `G-73WVCRFR02` is the property you want to keep, and that you have GA4 admin access to check Enhanced measurement and add the annotation.
- **This week:** the answers to B's questions (pixels, GTM access) and D's (Chartbeat).

## What actually happened
