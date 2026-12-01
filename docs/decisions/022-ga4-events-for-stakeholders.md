# 022: The same events in Google Analytics 4, plus events for underwriting and programming

**Decision.** Every HYFIN event that goes to Vercel Web Analytics (decision 021) also goes to the HYFIN GA4 property:
- **Property:** "HYFIN" (ID 304846646), tag `G-73WVCRFR02`, the one WordPress used, so history continues.
- **Where:** hyfin.org only.
- **Five new events,** for the people who sell and program the station.
- **Page views** carry the page's section and, on show pages, the show.

## Why this came up
Tarik (2026-12-01, switch day) asked for GA4 custom events "best for helping our underwriter, program director, etc", and for the same events built for Vercel.

The underwriting team already reads GA4. It's the tool media buyers know, and it has the audience demographics Vercel doesn't.

What was at stake:
- **WordPress's own GA events had mostly stopped working.** `play` recorded 0 events in the last 28 days, though it's marked as a key event.
- **The switch would end those events anyway,** because they watched WordPress page elements.

## Options
1. **One `trackEvent` call that sends to both Vercel and GA4 (chosen).**
   - **Costs:**
     - GA's script and cookies on hyfin.org, as WordPress had.
     - Two dashboards to keep in agreement.
2. **Rebuild the events in Google Tag Manager** (`GTM-TPSH7V4`), triggered by clicks on the page.
   - **Costs:**
     - Events live outside the code, where tests can't see them.
     - They break silently when the page changes, which is how WordPress's `play` died.
3. **GA4 only for page views** (what shipped in PR #61).
   - **Costs:** underwriting and programming get none of the listening or sponsor numbers.

## What we chose and why
**Tarik chose:**
- **All three proposed additions:** listening minutes by show, sponsor ad impressions, and section and show on page views.
- **Claude makes the GA4 settings changes** through Composio after this merges.
- **Archive WordPress's `email_address` and `wp_user_id` dimensions.** Personal data is against Google's rules.

**Claude chose:**
- **GA-style names:** the Vercel names, lowercased with underscores (`Listen 5 Min` → `listen_5_min`). It's one rule, so the two lists can't drift.
- **Donations carry `value` and `currency: USD`,** so GA totals them as revenue.
- **`utm_` tags aren't sent as parameters,** because GA reads campaigns from the address itself.
- **New events, for both Vercel and GA:**

| Event | Carries | For |
|---|---|---|
| `listen_end` | minutes played, show, button, app | Program director: **listening minutes by show** (summed), the web version of time spent listening |
| `sponsor_impression` | placement, Ad Manager line item, advertiser | Underwriting: sponsor ads shown, next to GA's audience reports |
| `sponsor_viewable` | same | Underwriting: ads actually on screen (Google's viewability rule) |
| `story_audio_play` | section | Newsroom: is on-demand audio used, and where |
| `song_preview_play` | page area | Music: how much people sample songs from the playlist |

- **Page views are sent by the site, not by GA's automatic "page changes" setting.** Each one carries:
  - `content_group`: the section (Music, Culture, Listen, Shows…). It's a built-in GA dimension.
  - `show`, on show pages.
  - **An address cleaned like Vercel's:** no search words, and staff pages are never sent.
- **Listen End is sent per stretch of listening:** when play stops, when the show changes (so minutes go to the show that was on), and when the tab closes. Adding them up gives total minutes per show.
- **Newsletter Signup and Form Submitted** are recorded on the server for Vercel. The browser sends GA's copy once the server confirms. A bot caught by the decoy field sends nothing.

## GA4 settings this needs (made after merge, property 304846646)
- **Custom dimensions** (event-scoped):
  - `show`, `from`, `app`
  - `section`, `source`
  - `plan`, `tier`, `frequency`
  - `platform`, `service`, `ticket`
  - `form`, `result`
  - `placement`, `line_item`, `advertiser`
- **Custom metric:** `minutes` (standard unit).
- **Key events:** `newsletter_signup`, `donation_complete`.
- **Archive:** `email_address`, `wp_user_id`.
- **Enhanced measurement on the hyfin.org stream:**
  - **Site search off.** A local test showed it sends search words (`search_term`) and the full address to Google, whatever the site sends. Decision 021 promised search words never leave the site.
  - **Page changes off,** because the site sends its own page views. A test saw no double counting with it on, but turning it off removes the risk, and WordPress doesn't use it.
- **An annotation for 2026-12-01:** "hyfin.org moved from WordPress to the new site".

## What we gave up
- **GA is blocked more often than Vercel.** Ad blockers stop Google's script, so GA's counts will run lower than Vercel's. Vercel stays the better count; GA has the demographics.
- **Ad Manager stays the billing record for sponsors.** `sponsor_impression` counts what the page rendered, and it won't match Ad Manager's numbers exactly.
- **A form that redirects after sending isn't counted in GA,** because the page leaves before the browser can send. Vercel still counts it on the server.
- **Listen End on a locked iPhone** arrives late or not at all, the same limit as the 5- and 30-minute marks.
- **More events on the Vercel bill,** mainly Listen End and the sponsor events. Still cents a month at HYFIN's traffic.
- **Old WordPress key events (`play`, `Support`) don't continue.** Comparisons across the switch need the annotation.

## How we'll know if this was right
- **In the first week after the switch:**
  - GA4 shows `listen_end` minutes by show.
  - `sponsor_impression` appears once Ad Manager serves the playlist banner.
  - Page views split by content group.
- **GA's `donation_complete` revenue** roughly tracks Funraise's online gifts (lower, because of blockers).
- **GA's daily page views stay within about 15% of Vercel's,** with no doubling.
- **No `view_search_results` or `search_term`** appears in GA after site search is switched off.

## What actually happened
