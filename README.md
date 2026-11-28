# hyfin-grove

> The new home of HYFIN, Radio Milwaukee's urban-alternative station: the full hyfin.org archive, new stories from NPR's content system, the live playlist and the program schedule, in one site that staff run from Payload CMS.

**Live test site:** https://hyfin-grove.vercel.app · **Admin:** https://hyfin-grove.vercel.app/admin
**Public beta:** 2026-12-01, at its own address. hyfin.org stays on WordPress until the domain switch.

Plans 1–5 of 7 are built and live (see [Status and roadmap](#status-and-roadmap)). The design is [`docs/superpowers/specs/2026-11-18-hyfin-site-launch-design.md`](docs/superpowers/specs/2026-11-18-hyfin-site-launch-design.md); every non-obvious choice has a plain-English record in [`docs/decisions/`](docs/decisions/).

---

## How it works

The site pulls from four places. Only one of them is ours to edit; the others are read.

```
 hyfin.org (WordPress) ──one-time import──►┐
                                           │
 NPR CDS (Brightspot stories) ──every 15 min──►  Payload CMS  ──►  the site
                                           │   (Postgres + Blob)     (Next.js on Vercel)
 Staff in the admin ──────────edit────────►┘          ▲
                                                       │ read live, never stored
 rm-playlist-v2 (songs, concerts, NPR Cadence schedule)┘
```

1. **The WordPress archive was imported once.** All 1,252 hyfin.org posts, their images and embeds now live in Payload. Every old address still works: `/2024/04/07/some-post` sends a permanent redirect to the new page.
2. **New stories arrive from NPR's Content Distribution Service (CDS)**, the shared content system NPR stations publish into from Brightspot. A scheduled job copies HYFIN's stories into Payload every 15 minutes, as read-only posts.
3. **The playlist, concerts and schedule are read live** from rm-playlist-v2, Radio Milwaukee's separate playlist app. It also caches HYFIN's NPR Cadence schedule (Cadence is NPR's on-air scheduling system). None of this is stored in Payload.
4. **Staff own everything else in Payload:** categories and tags, show descriptions and artwork, host photos and bios, redirects.

## The site at launch

| Page | Address | What it shows | Status |
|---|---|---|---|
| Story | `/<category>/<slug>` | An archive or CDS story, its embeds and audio | Live |
| Old links | every hyfin.org address in Google Analytics (3,883) | Permanent redirect to where the content lives now, or the content page at its old address | Live |
| Content pages | `/thewiz`, `/harlem`, `/mkemade`, `/aboutus`… | hyfin.org's content pages (Admin → Pages) | Live |
| Playlist | `/listen/playlist` | The last 24 hours of songs, live-updating, album art, 30-second previews, upcoming concerts in Milwaukee, Chicago and Madison | Live |
| Schedule | `/listen/schedule` | This week's programs in Central time, who's on now, hosts | Live |
| Shows | `/shows`, `/shows/<slug>` | Description, hosts, latest-episode tracklist, past episodes, the show's stories | Live |
| Hosts | `/hosts/<slug>` | Photo, bio, shows, recent sets, stories by the host | Live |
| Events | `/events`, `/events/<id>`, `/events/past` | Concerts by artists HYFIN plays plus HYFIN's own events: type and metro filters, month calendar, a page per event (recap and photos once it's over), and a past-events archive | Live |
| Home | `/` | Lead story beside a live "Signal log" of the last 12 songs, the latest stories, HYFIN's shows, the next concerts by artists HYFIN plays, and Milwaukee Made | Live |
| Sections | `/music`, `/culture`, `/milwaukee` | A lead story, then 24 stories a page (`?page=2`); Music adds its series and links to shows and DJs; NPR copies (Race stories in Culture, plus any staff added) sit among them by date ([decision 015](docs/decisions/015-npr-stories-in-payload.md)) | Live |
| NPR stories | `/npr/<id>` | An NPR story shown on HYFIN: the stored, self-refreshing copy (else a live read from CDS), credited to NPR, canonical npr.org | Live |
| Tags | `/tag/<slug>` | A tag's definition and its stories, 24 a page | Live |
| RSS | `/feed.xml` | The 30 newest stories (replaces hyfin.org's `/feed/`) | Live |

A persistent player sits at the top of every page. It plays the live stream by default, switches to a story's audio when asked, and keeps playing as you move between pages.

## Payload CMS

Payload 3 runs inside this Next.js app; the admin is at `/admin`. Data lives in Neon Postgres, files in Vercel Blob.

### Collections

| Collection | Holds | Notes |
|---|---|---|
| **Posts** | Every story | One category (Music, Culture or Milwaukee), up to 2 tags, optional show, optional audio, a `source` of `wordpress` or `cds`. CDS-owned fields (title, text, byline, audio…) are read-only on CDS and station posts, so an edit can't be lost on the next sync. A post saved without a feature photo takes the first photo in its text. |
| **Tags** | The shared tag list | 12 tags with written definitions (Business, Entertainment, Politics & Policy, History & Heritage, Tech & AI, Food, Community, Arts, New Releases, Interviews, Live & Concerts, Industry) |
| **Shows** | Radio programs and editorial series | Description, artwork, hosts, and the exact NPR Cadence program name that links it to the schedule |
| **Hosts** | People on air | Photo, bio, and the name Cadence uses for them |
| **Media** | Images and files | Stored in Vercel Blob; uploads go from the editor's browser straight to Blob |
| **Users** | Staff accounts | Roles `admin` and `editor` (see [Signing in](#signing-in-to-the-admin)) |
| **CDS sync status** (global) | Last sync run, last success, last error | Read-only; powers the health check |
| **Front page** (global) | The pinned lead story for the homepage, Music, Culture and Milwaukee | Any signed-in editor can change it. An empty, withdrawn or deleted pin falls back to the newest story with an image. |

Plugins: SEO (titles, descriptions, share images), Search (one index for admin and future site search), Redirects (one-off addresses staff manage), a media gallery for bulk image work, Vercel Blob storage, and `payload-oauth2` for Google sign-in.

### Schema changes go through migrations

Automatic schema syncing is off (`push: false`), so the dev server can never quietly change the shared database. Every change is a migration file in `migrations/`:

```bash
pnpm payload migrate:create <name>   # generate from the config; read it line by line before applying
printf 'y\n' | pnpm payload migrate  # apply (the prompt warns about dev mode; answering yes is expected)
```

Local development and production use **the same Neon database**, so a migration you apply locally is live immediately. Migrations here only add columns or tables, so code that hasn't deployed yet keeps working.

### Signing in to the admin

Staff sign in with **Google Workspace**. Only verified `@radiomilwaukee.org` accounts get in; the check is server-side code with its own tests ([decision 007](docs/decisions/007-google-workspace-sign-in.md)).

- **New staff become editors** automatically on first sign-in. Editors edit content; only admins manage users and roles.
- **Passwords are for admins only.** Editors can't log in with a password, reset one or set one, so turning off someone's Google account locks them out.
- **Sessions end at most 8 hours after sign-in**, however active the tab is; then Google checks the person again. An hour idle also signs you out.
- Preview deployments can't use Google sign-in (their addresses change every push); use the admin password there.

## The WordPress migration

Run once on 2026-11-18 from the hyfin.org REST API ([decision 003](docs/decisions/003-import-all-wordpress-posts-sorted-by-jev.md), full numbers in [`docs/migration/import-summary.md`](docs/migration/import-summary.md)).

| | |
|---|---|
| Posts on hyfin.org | 1,264 |
| Imported | **1,252** (Ladies First's 12 posts excluded: CDS owns that show) |
| Failed | 0 |
| Images copied to Blob | 2,784 files, about 1.0 GB |
| Categories | Music 628 · Culture 400 · Milwaukee 224 |
| Bylines | 1,251 of 1,252, read from each author's `<meta name="author">` (the WordPress API hides names) |

- **Sorting by Jev.** Jev is TypeSafe's model; it returns a category and tags with a confidence score instead of free text. Code keeps the rules: posts where Jev is less than 70% sure, posts from the last 18 months, and the 100 most-viewed posts go to a review queue (433 posts) for Tarik.
- **Embeds became real blocks.** YouTube, Spotify, Spreaker, NPR, PRX, Bandcamp, Apple Music, SoundCloud, Mixcloud players and Instagram/X/TikTok posts are recognized and rebuilt from an allowlist; anything unrecognized never becomes an iframe.
- **Old links.** Anywhere the site would answer "not found", one resolver (`lib/legacy/resolve.ts`) first checks Admin → Redirects (staff's one-offs), then pattern rules (`lib/legacy/patterns.ts`): dated stories, categories, tags, authors, events, podcasts, charts, feeds, `/wp-content/uploads/` images and more. It only ever sends people to this site, radiomilwaukee.org or our image storage.
- **Checking them.** `pnpm tsx scripts/check-old-links.ts --csv <GA export> [--base <url>]` requests all 3,883 Google Analytics addresses and writes a report to `.superpowers/link-check/`. Addresses allowed to fail, each with a reason, live in `data/link-check-exclusions.txt`. The GA export is never committed (public repo).
- **The switch** is a written runbook: [`docs/runbooks/domain-switch.md`](docs/runbooks/domain-switch.md).

Re-run tools: `pnpm import:wp --slug <slug>` for one post, `--all --refresh` to re-import (reviewed posts keep their category and tags).

## Analytics (decision 021)

**Vercel Web Analytics** (Pro + Web Analytics Plus): page views and these custom events. There are no cookies and no personal data. Staff pages (`/admin`, `/staff`, `/api`) aren't counted, and page addresses keep only `utm_` tags, so search words never leave the site.

| Goal | Event | Properties | Fires when |
|---|---|---|---|
| Listening | Listen Start | show, from, app | the live stream starts (a pause under a minute continues the same listen) |
| | Listen 5 Min / Listen 30 Min | show, from, app | that much continuous play |
| Membership | Support Click | from | a link to /support |
| | Donate Start | plan, tier, frequency | a plan is picked on /support |
| | Donation Complete | plan, tier, frequency, amount, utm_source, utm_campaign | Funraise reports a gift |
| | Newsletter Signup (server) | from, result, utm_source, utm_campaign | Mailchimp accepts the address |
| Journalism | Story Read | section, source | the end of a story comes into view after 10 s or more |
| Music | Song Link Click | service, from | a Spotify or Apple Music link |
| Community | Ticket Click | event, from | a ticket link (`data-ticket`) |
| | Form Submitted (server) | form | a Form Builder form is saved |
| App | App Opened | platform | the installed app opens (once per visit) |

- **The event list** lives in `lib/analytics/events.ts`, and the rules sit next to it in `lib/analytics/`.
- **To add a ticket link,** give it `data-ticket="<event name>"`. Links to /support and to Spotify or Apple Music are picked up automatically.
- **Testing:** `e2e/analytics.spec.ts` checks, on every preview deployment, that one page view is sent per load, with no search words.
- **On Vercel, the script loads from a random path** (e.g. `/183b13310b95eb12/script.js`), not `/_vercel/insights/`, so ad blockers don't recognize it.
- **Automated browsers send nothing:** Vercel's script skips visits with `navigator.webdriver` set, so bots and test runs don't count.
- **Not the official listening count:** that's the stream host's and Nielsen's.
- **Not the record of money:** that's Funraise.

## Ads (issue #22)

**Admin → Ads** turns Google Ad Manager spots on and off ([decision 020](docs/decisions/020-ads-controlled-in-payload.md)). Campaigns, dates and creatives stay in Ad Manager.
- **Switches:** one site-wide switch, plus one per spot. A spot shows only when both are on, and it's between its optional start and end dates.
- **The first spot:** "Playlist banner", under On air on `/listen/playlist`. Ad unit `HYFIN-Playlist-Banner`, 300×50 on phones and 728×90 on desktop. It ships off.
- **Before switching it on:** ad ops creates that unit in Ad Manager (network `118058336`) and targets a campaign at it. Every request carries `site=hyfin` and `page=playlist`.
- **Google's tag** (`gpt.js`) loads only on a page with a switched-on spot. The box reserves the ad's height, and collapses when Google has nothing for it or an ad blocker stops the tag (`components/ads/AdSlot.tsx`, rules in `lib/ads/slots.ts`).

## Site search (plan 12)

Visitors search from the header (or press `/`), the phone top bar's search button, or `/search?q=` ([decision 019](docs/decisions/019-site-search-in-postgres.md)). It finds stories (NPR copies labelled NPR), shows, hosts, events and pages, plus songs HYFIN played in the last 30 days (rm-playlist's own search).
- **How it works:**
  - **Rows:** every item keeps a row in the search plugin's table, refreshed on save by `lib/search/sync.ts` (the logic is in `lib/search/rows.ts`). A `visible` flag hides withdrawn stories and hidden or unpublished events.
  - **Ranking:** Postgres full-text search (migration `search_fts`: English stemming, accents folded, title > summary > text), with upcoming events boosted, and close title matches filling in for typos (`lib/search/query.ts`).
  - **The panel's endpoint:** `/api/site-search`, limited to 30 a minute per visitor.
- **Admin → Search queries:** what visitors searched for on `/search` (words, result count, time; nothing about who), kept 90 days. Filter Results equals 0 to find what people can't find.
- **Rebuild the index:** `pnpm tsx --env-file=.env.local scripts/search-reindex.ts [--dry-run]`. It's safe to rerun, since it updates rows that exist and adds missing ones.

## NPR stories (plan 11)

NPR's own stories are kept as **self-refreshing, read-only copies** (`source: "npr"`; [decision 015](docs/decisions/015-npr-stories-in-payload.md)), because CDS marks them "display-only: refresh regularly, do not store beyond display":
- **Automatically:** the 15-minute cron (`lib/npr/sync.ts`) copies the 4 newest stories from NPR's Race topic into Culture.
- **By staff:** **Admin → Add from NPR** (`/admin/npr`, also a button on the Posts list) searches NPR's newest stories (CDS has no text search, so it matches titles and teasers), or takes a pasted npr.org link. You pick a section and add. Adding a Race copy marks it picked and moves it.
- **Every run:**
  - refreshes every copy;
  - withdraws (hides, text cleared) any copy NPR stops serving or makes premium;
  - deletes unpicked Race copies 30 days after NPR published them;
  - if CDS is unreachable, hides copies nobody could confirm for 24 hours.
- **Where copies show:** at `/npr/<id>` (their section address redirects there), credited to NPR, with npr.org as the canonical address. They're never in `/feed.xml` or `/sitemap.xml`.
- **Locked fields:** title, text, date and audio are locked; section, tags and show are yours. The Posts list has a **Source** column (filter by it with the list's Filters).
- **By hand:** `pnpm tsx --env-file=.env.local scripts/npr-sync.ts [--dry-run]`.

## CDS sync

A Vercel cron calls `/api/cron/cds-sync` every 15 minutes ([decision 005](docs/decisions/005-cds-sync-design.md)).

- **What counts as HYFIN.** CDS has no HYFIN flag, so stories are found by Radio Milwaukee's owner ID plus the `HYFIN` tag or a HYFIN series: Ladies First, In The Mix, La Alternativa ([decision 001](docs/decisions/001-hyfin-content-by-series-id.md)). DJ Takeover is not HYFIN.
- **Skipped:** premium NPR content, and CDS copies of WordPress posts (`hyfin-<id>`), which are already imported.
- **Withdrawn, not deleted.** A story that disappears from CDS is hidden from the site but kept in the database.
- **Bylines.** Read from CDS biography records. When CDS names no author, the series default applies (Ladies First → Element Everest-Blanks, La Alternativa → Paula Lovo).
- **Health.** `/api/cron/cds-sync/health` answers 200 when the last success is under an hour old, 503 otherwise. A GitHub Action checks it hourly and fails loudly.
- **Players.** Brightspot HTML blocks are dropped, except an iframe on the embed allowlist (Mixcloud, YouTube, Spotify…), which becomes a player. `scripts/refresh-cds-bodies.ts` rebuilds stored text after a converter change.
- Run by hand: `pnpm cds:sync --dry-run`, then `pnpm cds:sync`.

### Uniquely Milwaukee from radiomilwaukee.org

Uniquely Milwaukee pages never reach CDS, so the same cron then reads `radiomilwaukee.org/tags/hyfin.rss` ([decision 009](docs/decisions/009-uniquely-milwaukee-from-station-feed.md)). Uniquely Milwaukee items in it become Milwaukee stories on the Uniquely Milwaukee show (`source: station`); their text and audio come from the episode's podcast-feed copy in CDS, matched by title and date. Tag an episode HYFIN on radiomilwaukee.org and it arrives within 15 minutes. The feed holds only the 10 newest HYFIN items. Run by hand: `pnpm tsx --env-file=.env.local scripts/station-sync.ts [--dry-run]`.

## Listen: playlist, schedule, shows, hosts

All from rm-playlist-v2's public queries ([decision 006](docs/decisions/006-listen-data.md)). rm-playlist-v2 caches HYFIN's NPR Cadence schedule and returns real airings (start and end times), so this site does no time-zone arithmetic. Everything shows Central time.

- **Playlist.** Opens on the last 24 hours; 60 songs at first, "Show earlier songs" for more; the ← → picker shows full past days. New songs appear without a reload. Songs with an Apple Music ID get a 30-second preview that pauses the live stream and resumes it afterwards. Upcoming concerts appear as a red LIVE row under the song, with a Tickets button.
- **Schedule, shows and hosts** join Cadence's airings to what staff keep in Payload; Payload's text and photos win. Episode tracklists come from the playlist over the airing's time window.
- **Seeding.** `scripts/seed-listen.ts` creates shows and hosts from Cadence's program list, the lineup sheet (`data/hyfin-lineup.json`) and the staff pages on radiomilwaukee.org. It only creates and fills empty fields; it never overwrites a staff edit. Dry run first: `pnpm tsx --env-file=.env.local scripts/seed-listen.ts --dry-run`.

## Support page

`/support` (plans 8 and 10, decision 012). Every word, the prices and which Funraise form each opens, the tee photo, impact numbers (with an on/off switch), social links, the legal line and the thank-you shipping line are edited in Admin → Support page. Anything left empty shows the built-in copy (`lib/supportContent.ts`), so the page never goes blank. The admin refuses a Funraise form number that isn't a whole number and a fallback link that isn't a `https://funraise.org/give/Radio-Milwaukee/…` page. `scripts/seed-support-page.ts` fills only empty sections.

## Forms

Staff build public forms in Admin → Forms (Payload's Form Builder, [decision 014](docs/decisions/014-forms-and-email.md)): text, email, long text, dropdown, checkbox and message blocks, a thank-you message or a redirect, and who gets emailed. To publish one, create a Page and pick the form in its **Form** field: it shows under the page's text at `hyfin.org/<slug>`. "Submit music" is at `/submit-music` (`scripts/seed-forms.ts`).

Before anything is saved, a hidden decoy field catches bots, each visitor gets 5 posts a minute per form, and Cloudflare Turnstile checks for a person. Only the form's own fields are stored, at most 5,000 characters each. Payload's public API can't create submissions, so nothing goes around those checks. A failed email is logged, and the submission still saves. The 15-minute cron deletes submissions older than 12 months.

## Installable app (PWA)

Phase A of [plan 15](docs/superpowers/plans/2026-11-20-launch-15-mobile-app-pwa.md) ([decision 018](docs/decisions/018-phone-app-as-pwa.md)).
- **Installing:** `app/manifest.ts` makes the site installable. It opens full-screen and black. Its icons come from `scripts/make-app-icons.ts`, and long-pressing the icon offers Listen live, Playlist and Events shortcuts. Visits from the installed app arrive as `/?source=pwa`.
- **The service worker** (`public/sw.js`, production builds only) handles caching:
  - **Pages:** network first. If the network takes over 3 seconds or fails, a saved copy is shown. A page that was never saved redirects to `public/offline.html`, which lists the pages saved on the phone.
  - **Build files:** saved on first use.
  - **Images:** the saved copy shows while it refreshes in the background.
  - **Never cached:** the admin, `/api`, `/staff`, server actions (POST), and anything from another site (the stream, Funraise, Mailchimp, Cloudflare).
  - **The rules** are in `public/sw-rules.js` (`tests/pwa-cache-rules.test.ts`).
- **Updates:** a new worker waits, and visitors see "New version of HYFIN · Refresh". It never reloads on its own, so the stream isn't cut off. To force everyone onto new caches, bump `VERSION` in `sw.js`.
- **The phone shell** (phase B, below the `lg` breakpoint) replaces the header and top player bar:
  - **Top bar:** "HYFIN /section". In the installed app, inner pages get a back button.
  - **Mini-player above the tab bar:** the song, artist, and "DJ until…". A green pin opens the artist's next show when they have one nearby, and a blue "Live" button returns from a story to the stream.
  - **Bottom tabs:** Home · Listen · Stories · Milwaukee · More. "More" opens a Konsta bottom sheet that closes on a drag down, Escape or a tap outside.
  - **Lock screen:** the Media Session API shows the song, the DJ and the cover art, with play and pause.
  - **The code:** `components/mobile/`, with the logic in `lib/mobile/` (`tests/mobile-shell.test.ts`).
- **Phase C: the native feel:**
  - **Latest swipes** (scroll-snap, 232 px cards, "Swipe · N stories").
  - **Screens slide:** forward into a story, and a quick crossfade between tabs (`app/(frontend)/template.tsx` plus `globals.css`). Phones only, and off for reduced motion and Stabilize.
  - **Pull down to refresh** in the installed app.
  - **Share buttons** on stories and events (the phone's share sheet, else copy the link).
  - **A slim "Add HYFIN to your home screen" card:** from the second visit or a minute of listening. iPhone Safari gets the steps, Android Chrome its install prompt, and "Not now" lasts 30 days.
  - **Device tests:** `e2e/phone-app.spec.ts` runs against every deployment from `smoke.yml`. Locally: `BASE_URL=http://localhost:3007 pnpm exec playwright test`.
- **Kill switch:** if a release misbehaves, replace `public/sw.js` with the two lines in its header comment and deploy. Every visitor's worker then removes itself and its caches on their next visit.

## Newsletter

**Newsletter** is in the header on every page (green, after the sections). Signup boxes sit on `/newsletter` (the case for joining, editable in Admin → Newsletter page), in a green-framed panel on the homepage right after Latest, in the playlist's sidebar (red; on phones a one-line link above the songs), at the end of every story, under the events list and in the footer ([decision 017](docs/decisions/017-newsletter-in-header-and-early.md)). Each one runs the forms' spam checks, then adds the person to Mailchimp's HYFIN List as **pending**, so Mailchimp's confirmation email decides ([decision 016](docs/decisions/016-newsletter-straight-to-mailchimp.md)). Mailchimp tags them `hyfin-site` and `signup:<home|footer|story|events|playlist|page>`. The site never marks anyone subscribed and never stores or logs an address:
- **Already subscribed:** they see "already in the Fam".
- **Unsubscribed before:** they're set back to pending, which sends one confirmation email.
- **Addresses Mailchimp won't re-add:** they get a link to the list's own Mailchimp signup page.

The old `/hyfin-fam-newsletter/` redirects to `/newsletter`.

## Events

One Events collection in Payload ([decision 013](docs/decisions/013-events-in-payload.md), which replaces 008's live reads). The 15-minute cron syncs rm-playlist-v2's concerts (every upcoming date for artists in HYFIN's last 30 days of rotation, Milwaukee, Chicago and Madison) into it: it writes only the fields it owns (read-only to staff), never deletes, and looks up a future concert that drops off the list so a cancellation reaches its page. Staff add HYFIN's own events in Admin → Events, with six types: concert, HYFIN event, community, workshop or panel, party or DJ night, live broadcast. Staff can hide or feature any event, swap its image, and add a description, a recap and photos. `/events` has type chips, metro tabs, a month calendar and "Coming up"; `/events/past` lists past events, newest first. Each event has a page at `/events/<slug>` (synced concerts keep their rm-playlist id as the slug), with schema.org event data; past, cancelled and postponed events keep their pages but say so and aren't indexed. The home page's "Heard on HYFIN" block and the playlist's "In town" box show concerts from the same collection. `pnpm tsx --env-file=.env.local scripts/events-sync.ts --dry-run` runs the sync by hand.

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16.4 (App Router), React 19, TypeScript |
| CMS | Payload 3.94 (inside the Next.js app), Lexical rich text |
| Database and files | Neon Postgres, Vercel Blob |
| Styling | Tailwind CSS 4; Archivo, Archivo Black and IBM Plex Mono |
| Player controls | UI SDK (beta) for accessible buttons and sliders ([decision 004](docs/decisions/004-ui-sdk-for-the-player.md)) |
| Live data | Convex client reading rm-playlist-v2's public queries |
| Sorting | Jev (TypeSafe) for categories and tags |
| Sign-in | Google Workspace via `payload-oauth2` (PKCE) |
| Hosting | Vercel; Vercel Cron for the CDS sync |
| Tests and CI | Vitest; GitHub Actions for typecheck, tests, build, post-deploy smoke checks, and the hourly CDS heartbeat |

## Run it locally

**Prerequisites:** Node 24, pnpm, and access to the shared Neon database (`vercel env pull` if you're on the Vercel project).

```bash
pnpm install
cp .env.example .env.local   # fill in the values below
pnpm dev -p 3007             # http://localhost:3007 (port 3000 is often taken)
```

| Variable | What it is | Required |
|---|---|---|
| `DATABASE_URL` | Neon Postgres (pooled), set by the Vercel Neon integration | Yes |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob, set by the Blob integration | Yes |
| `PAYLOAD_SECRET` | Signs admin sessions; any long random string | Yes |
| `NPR_CDS_TOKEN` | CDS bearer token (from NPR Member Partnership) | Yes |
| `NPR_SERVICE_ID` | Radio Milwaukee's CDS service ID (`s921`) | Yes |
| `NPR_LADIES_FIRST_SERIES_ID` | Ladies First's CDS collection (`g-s921-13049`), for the early homepage | Yes |
| `TYPESAFE_API_KEY` | Jev sorting, server-only | For the import and CDS sync |
| `NEXT_PUBLIC_HYFIN_STREAM_URL` | The live stream | Yes |
| `NEXT_PUBLIC_RM_PLAYLIST_CONVEX_URL` | rm-playlist-v2's Convex address | Yes |
| `NEXT_PUBLIC_SITE_URL` | Public address for canonical links, share links and Google sign-in; defaults to the vercel.app address | At launch |
| `CRON_SECRET` | Password Vercel Cron sends to the sync route | Production |
| `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET` | Google sign-in; leave empty for password-only | Optional |
| `GOOGLE_OAUTH_SERVER_URL` | Local dev only: `http://localhost:3007` | With Google locally |
| `RESEND_API_KEY` | Sends form notifications (decision 014); without it, emails are written to the server log | For form emails |
| `EMAIL_FROM` | Sending address; defaults to `forms@mail.hyfin.org` | Optional |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Cloudflare Turnstile, the human check on public forms; skipped when empty | Production |
| `MAILCHIMP_API_KEY` | Newsletter signups into the HYFIN List (decision 016); the data center (`us7`) comes from the key's end | For signups |
| `MAILCHIMP_AUDIENCE_ID` | The HYFIN List: `dbf0d7bdf6` | For signups |
| `FORMS_NOTIFY_TO` | Who `scripts/seed-forms.ts` sets to receive "Submit music" emails (staff can change it in the admin) | When seeding |

### Scripts

| Command | What it does |
|---|---|
| `pnpm dev` / `pnpm build` | Dev server / production build |
| `pnpm test` | All Vitest tests |
| `pnpm lint` | ESLint |
| `pnpm payload migrate:create <name>` / `pnpm payload migrate` | Create / apply a migration |
| `pnpm generate:types` | Regenerate `payload-types.ts` |
| `pnpm import:wp --slug <s>` / `--all` | WordPress import (writes `docs/migration/` reports) |
| `pnpm cds:sync [--dry-run]` | Run the CDS sync by hand |
| `pnpm seed:tags` | Seed the tag list |
| `pnpm census:wp` | Count what hyfin.org's posts contain (embeds, images) |
| `pnpm tsx --env-file=.env.local scripts/seed-listen.ts [--dry-run]` | Seed shows and hosts |
| `pnpm tsx --env-file=.env.local scripts/backfill-wp-bylines.ts [--dry-run]` | Fill archive bylines from hyfin.org |
| `pnpm tsx --env-file=.env.local scripts/assign-nmm.ts [--dry-run]` | Put New Music Mondays posts (matched by title) on the New Music Mondays show |
| `pnpm tsx --env-file=.env.local scripts/station-sync.ts [--dry-run]` | Import HYFIN-tagged Uniquely Milwaukee episodes from radiomilwaukee.org |
| `pnpm tsx --env-file=.env.local scripts/backfill-hero-from-body.ts [--dry-run]` | Give stories with no feature photo the first photo in their text |
| `pnpm tsx --env-file=.env.local scripts/refresh-cds-bodies.ts [--dry-run]` | Rebuild stored CDS story text after a converter change |
| `pnpm tsx --env-file=.env.local scripts/seed-forms.ts [--dry-run]` | Create the "Submit music" form and its page (skips what exists) |

## Project structure

```
hyfin-grove/
├── app/
│   ├── (frontend)/        # the public site: stories, listen/, shows/, hosts/, legacy redirects
│   └── (payload)/         # admin, REST/GraphQL API, cron routes (cds-sync + health)
├── collections/           # Payload collections (Posts, Tags, Shows, Hosts, Media, Users)
├── globals/               # CdsSyncStatus, FrontPage
├── components/            # player/, story/, listen/, admin/
├── lib/
│   ├── cds/               # CDS client, mapping, sync plan and engine
│   ├── wordpress/         # import, HTML → Lexical, embeds
│   ├── listen/            # rm-playlist reads, time helpers, playlist/schedule logic
│   ├── sorting/           # Jev questions and rules
│   └── auth/              # Google staff check, password and session guards
├── migrations/            # every schema change, in order
├── scripts/               # import, sync, seeds, backfills
├── data/                  # hyfin-lineup.json
├── tests/                 # Vitest
└── docs/                  # spec, plans, decisions, learning log, migration reports, mockups
```

## Things that will bite you

- **This is Next.js 16.** APIs changed (for example, `searchParams` is a promise). Read `node_modules/next/dist/docs/` before writing routes; see `AGENTS.md`.
- **jsdom must never reach the live server.** The WordPress import uses jsdom to parse HTML; importing it from anything the site or Payload config loads 500'd production once. `tests/serverBundle.test.ts` fails the build if it happens.
- **One shared database.** Local scripts write to the same Neon database production reads. Use `--dry-run` first; seeds and backfills only fill empty fields.
- **CDS filters fail silently.** A wrong ID returns HTTP 200 and an empty list. Check one known story before trusting a count ([learning log](docs/LEARNING-LOG.md)).
- **Payload's Local API skips access rules by default.** Field access only applies when a Local API call passes `overrideAccess: false`, and partial group updates merge with stored values.

## Docs

- **Design:** [`docs/superpowers/specs/2026-11-18-hyfin-site-launch-design.md`](docs/superpowers/specs/2026-11-18-hyfin-site-launch-design.md)
- **Plans** (one per step of work): [`docs/superpowers/plans/`](docs/superpowers/plans/)
- **Decisions**, in plain English, with a "what actually happened" line Tarik fills in later:
  1. [HYFIN content by series ID](docs/decisions/001-hyfin-content-by-series-id.md)
  2. [Payload as the content store](docs/decisions/002-payload-as-the-content-store.md)
  3. [Import all WordPress posts, sorted by Jev](docs/decisions/003-import-all-wordpress-posts-sorted-by-jev.md)
  4. [UI SDK for the player](docs/decisions/004-ui-sdk-for-the-player.md)
  5. [CDS sync design](docs/decisions/005-cds-sync-design.md)
  6. [Where the Listen pages get their data](docs/decisions/006-listen-data.md)
  7. [Google Workspace sign-in](docs/decisions/007-google-workspace-sign-in.md)
  8. [Events from rm-playlist-v2](docs/decisions/008-events-from-rm-playlist.md)
- **Learning log:** [`docs/LEARNING-LOG.md`](docs/LEARNING-LOG.md): what we expected, what happened, what we now believe.
- **Editor's guide** to labeling HYFIN content in Brightspot: [`docs/editor-guide-organizing-hyfin-content.md`](docs/editor-guide-organizing-hyfin-content.md)
- **Mockups:** Figma `ivuHFQdgrfMAxldRrsq3nP` (the reference); runnable HTML copies in [`docs/mockups-html/`](docs/mockups-html/)

## Status and roadmap

| Step | What | Status |
|---|---|---|
| 1 | First slice: one post end to end, story page, player, old-link redirect | Done |
| 2 | All 1,252 posts, embeds, images, SEO, search | Done |
| 3 | CDS sync every 15 minutes, with health check | Done |
| 4 | Listen: playlist, schedule, show and host pages | Done |
| — | Google Workspace sign-in for staff | Done |
| 5 | Events page and event pages (concerts by artists HYFIN plays) | Done |
| 6 | Homepage, Music / Culture / Milwaukee, tag pages, New Music Mondays show, RSS | Done |
| 7 | Every old hyfin.org address lands somewhere; content pages; sitemap; domain switch runbook | Done (switch pending) |

Before the beta: wipe the shared database's test posts, set `NEXT_PUBLIC_SITE_URL`, and finish Tarik's review queue. After launch: artist pages (from play history, stories and concerts), drops, podcasts, listener accounts.

## The CDS spec and MCP server

NPR documents CDS in prose but publishes no machine-readable spec. We wrote one while building this site and moved it to its own repo, [npr-cds-openapi](https://github.com/tmoody1973/npr-cds-openapi), so other stations can use it. From it, [Cortex](https://github.com/cortex-docs/cortex) generates an MCP server (a tool AI assistants can call) with one tool per CDS operation.

```bash
npx -y npr-cds-mcp setup                                 # asks for your CDS token once
claude mcp add npr-cds -s user -- npx -y npr-cds-mcp
```

Then ask Claude things like "what are the three newest Ladies First episodes?" Details are in that repo's README.

## Contributing

Issues and pull requests are welcome, especially from other NPR member stations using CDS. Work happens on branches with a pull request; CI must pass, and every deploy is smoke-tested with real page requests. Decisions that could reasonably have gone another way get a record in `docs/decisions/`; the "what actually happened" line is written by a human, after the fact.

## License

MIT for the code and docs we wrote. Use of CDS content is governed by NPR's API Terms of Use for Stations.
