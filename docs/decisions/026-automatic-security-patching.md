# 026: Get security patches proposed automatically, and fix the 13 known ones now

**Decision.** HYFIN gets a weekly bot-opened pull request (a proposed change someone reviews before it goes in) for dependency updates, Node is pinned to the version Vercel runs, and 13 of the 14 known vulnerabilities are patched by forcing newer versions of packages buried inside other packages.

## Why this came up
Tarik asked how the site and server get TypeScript and Node security patches. Checking showed nothing proposed updates automatically. The audit command for this project (`pnpm audit --prod`) reported 14 known vulnerabilities: 5 high, 4 moderate, 5 low. A first check with the wrong tool (`npm audit`, which does not understand this project's package manager) said "none", so the real number only appeared on the second try. Node was also unpinned: Vercel and CI run Node 24, a laptop ran Node 26.

What was at stake: the site is live and takes newsletter signups and event submissions. A known hole that nobody is told about stays open until someone happens to look.

## Options
1. **Weekly update PRs plus targeted fixes now (chosen).**
   - Dependabot (GitHub's built-in update bot) opens one grouped PR per week for small updates, and separate PRs for big version jumps and for security fixes. Our existing checks (typecheck, lint, tests, build) run on each one.
   - **Cost:** someone has to review and merge a PR a week, and a green check does not prove the site still behaves.
2. **Update everything by hand when we remember.**
   - No new files.
   - **Cost:** this is how 14 vulnerabilities piled up unseen.
3. **Auto-merge any update that passes the checks.**
   - Zero effort.
   - **Cost:** the checks do not click through the site. A passing update could still break something a listener sees, with no human looking.

## What we chose and why
**Claude proposed and built** option 1; **Tarik** approved going ahead. Fixes use "overrides": a line that says "wherever any package asks for an old version of X, install the patched one instead." It is faster than waiting for each upstream package to ship its own fix.

- **Left alone on purpose:** one moderate issue in `esbuild` (a build tool), pulled in through the database migration tooling. It only affects a development server, not the live site, and forcing a newer version could break migrations that were not tested here.
- **Not done yet:** a CI step that fails the build on new high-severity vulnerabilities. It would be useful, but it only makes sense once the count is near zero.

## What we gave up
- **Overrides are a promise to remember.** If the package that pulled in the old version later needs it, the override can cause a quiet conflict. Each line has a comment saying when to delete it.
- **One major jump:** `happy-dom` moved from version 20 to 21 inside Payload's rich-text package. Tests and the build pass, but nothing exercised rich-text editing in the admin by hand.
- **A weekly chore.** A bot PR that nobody merges is no better than no bot.

## How we'll know if this was right
- `pnpm audit --prod` shows 1 moderate finding (esbuild) and nothing else, and stays that way a month from now.
- A Dependabot PR appears within a week of merging, and at least one gets merged.
- Staff can still edit and save a story in the admin after this deploys (the one thing the tests do not cover).

## What actually happened

