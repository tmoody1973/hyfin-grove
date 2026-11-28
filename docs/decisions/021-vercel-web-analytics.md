# 021: Vercel Web Analytics, with events chosen for a public radio station

**Decision.** HYFIN measures its audience with **Vercel Web Analytics** (with the Web Analytics Plus add-on). That's page views plus 12 custom events, grouped by what a public media station is judged on: listening, membership, journalism, music discovery, community, and the phone app.
- **No cookies, no personal data.**
- **Staff pages aren't counted.**
- **Search words never leave the site.**

## Why this came up
Tarik (2026-11-28) asked for analytics with "custom events that make the most sense for a public radio station or media brand", and then asked whether newsletter and donation **conversions** could be tracked.

The site had no analytics at all. What was at stake: without numbers, HYFIN can't tell
- which shows hold listeners,
- which placements bring in members and newsletter readers,
- whether NPR stories are read,
- what to show sponsors, promoters and funders.

## Options
1. **Vercel Web Analytics with custom events (chosen).**
   - Cookieless, built into the host, and the HYFIN team is already on Vercel Pro.
   - **Costs:** $0.03 per 1,000 events plus $10/month for Plus. Simpler reports than Google Analytics: no funnels or audience demographics.
2. **Google Analytics 4.**
   - Free, deeper, and familiar to underwriting sales.
   - **Costs:** it uses cookies, so a consent banner is usually needed, and Google gets the audience data. It's also heavier on the page.
3. **PostHog or a similar product-analytics tool.**
   - Funnels and session replay.
   - **Costs:** another vendor and another script, and more data about each visitor than a station site needs.

## What we chose and why
**Tarik chose:**
- Vercel Web Analytics with the **Plus** add-on. That allows 8 properties per event instead of 2, adds UTM campaign tags (so a Giving Tuesday email shows up as the source of donations), and keeps 24 months of history.
- **All 10 proposed events,** plus newsletter and donation conversions.

**Claude chose the event design:**
- **Listening:**
  - **Listen Start**, plus marks at **5 minutes** (the same rule radio ratings use to count a listener) and **30 minutes** (loyal listening).
  - Each carries the show on air, the button that started it, and whether it was the installed app.
  - A pause under a minute continues the same listen.
- **Donations, as a funnel:** Support Click → Donate Start (plan picked) → Donation Complete (Funraise's success signal), with the plan's price label, tier, frequency, amount and campaign.
- **Newsletter Signup:** recorded **on the server** when Mailchimp accepts the address, so ad blockers can't hide it. It carries the placement, the result, and the campaign tags carried from the page.
- **Story Read:** the end of the story comes into view after at least 10 seconds. It's split by section and source (HYFIN, NPR, Radio Milwaukee).
- **Song Link Click, Ticket Click, Form Submitted, App Opened:** evidence for labels, promoters and funders, and for app use.
- **Link clicks are worked out from the links themselves:** Support links, Spotify/Apple Music hosts, and links marked `data-ticket`. So server-rendered pages need no extra code.
- **A page view's address keeps only `utm_` tags.** Query text (which can hold search words) is stripped, and `/admin`, `/staff` and `/api` are dropped.
- **Events wait for Vercel's script to start,** because it silently drops anything sent before then.

## What we gave up
- **Not official listening numbers.** The stream host's and Nielsen's numbers remain the official ones. These show which buttons and pages start listening, and which shows keep people.
- **Locked iPhones undercount** the 5- and 30-minute marks, because iOS pauses the page's code. It's the same limit as the lock-screen player.
- **Donations outside this page aren't counted:** Funraise's hosted fallback page, radiomilwaukee.org, mail, phone. **Funraise remains the record of money.** The amount is Funraise's if its success signal reports one, otherwise the plan's price label.
- **The double opt-in confirmation click** happens in Mailchimp. Its report has the confirmation rate. Counting it here would need a Mailchimp webhook.
- **Ad blockers hide some page views.** Vercel's script is first-party, so it's blocked less often than Google Analytics.
- **No funnel or cohort reports:** conversion rates are events divided by visitors, read in the dashboard.

## How we'll know if this was right
- **Within a week of launch:** the dashboard shows Listen Start by show, and Support Click → Donate Start → Donation Complete counts that roughly match Funraise's own number of online gifts.
- **Newsletter Signups by placement** match the `signup:<placement>` tags Mailchimp records.
- **Story Read divided by story page views** gives a believable read-through rate.
- **The monthly event bill stays in single digits.**

## What actually happened
