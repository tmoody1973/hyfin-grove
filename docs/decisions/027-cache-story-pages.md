# 027: Keep story pages for five minutes instead of rebuilding them for every visitor

**Decision.** Story pages (`/music/some-story`) are built once, kept at the edge for up to five minutes, and rebuilt early whenever staff save that story.

## Why this came up
On the evening of Dec 19 a crawler calling itself Pinterest's bot made about 17 requests a second for 3.5 hours. Vercel's usage alert fired (function invocations 5.3× normal, CDN requests 7.9×). Every request was a cache miss: the server rebuilt the page each time, because Next.js treats a page with a variable address part (the story's name) as "build on demand, never keep". Nothing was broken. But the cost of a burst scaled with the number of requests, not the number of stories.

What was at stake: a bill that depends on strangers' bots, and a site that slows down for real listeners during a burst.

## Options
1. **Keep story pages for five minutes (chosen).**
   - A story is built at most once per five minutes per address, however many people or bots ask. Staff saves refresh the page immediately.
   - **Cost:** a visitor can see a story up to five minutes old if the change came from somewhere other than a staff save in the admin.
2. **Block or slow the bot with firewall rules.**
   - Stops this bot.
   - **Cost:** it does nothing about the next bot with a different name, and a wrong rule can lock out real listeners or break Pinterest sharing. We may still add a rate limit later for the pages that cannot be cached.
3. **Do nothing; the spike resolved itself.**
   - Zero work.
   - **Cost:** the next burst costs the same, and it might not stop after 3.5 hours.

## What we chose and why
**Claude proposed and built** option 1; **Tarik** approved it. Story pages hold no per-visitor content, so keeping a copy is safe. Five minutes is a middle value: long enough that a bot sweep costs almost nothing, short enough that a missed refresh fixes itself quickly.

Three details:
- A story that does not exist yet is also kept as "not found" for five minutes. Creating the story in the admin refreshes that address, so a new story appears at once.
- If a story's address changes (new title or category), both the old and new address are refreshed.
- If a refresh fails (for example a script saving a story outside the web server), the save still succeeds and a warning is logged.

## What we gave up
- **Freshness for outside changes.** The NPR sync and scripts save stories too. If one of them runs outside the web server, the refresh cannot fire and the story is up to five minutes old.
- **Pages that stay slow.** Home, events, playlist, schedule, shows, search and the category lists are still rebuilt per request, because they show live or paged data. This does not protect them.
- **One more thing that can go wrong.** A bug in the refresh hook could leave a stale page. The five-minute limit caps how long.

## How we'll know if this was right
- On a deployed copy, the second visit to a story page returns `x-vercel-cache: HIT`.
- After saving a story in the admin, the story page shows the change on the next load, not five minutes later.
- In the next bot burst, function invocations rise much less than CDN requests do.

## What actually happened

