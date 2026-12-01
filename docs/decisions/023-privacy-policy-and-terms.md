# 023: Privacy policy and terms adapted from Radio Milwaukee, with HYFIN's real practices

**Decision.** hyfin.org has its own Privacy Policy (`/privacy-policy`) and Terms of Use (`/terms-of-use`):
- **Where they live:** ordinary Pages in Payload (Admin → Pages), linked from the footer.
- **Text:** adapted from radiomilwaukee.org's Termly-generated documents.
- **Corrected:** the facts about what the site collects and shares.
- **Old addresses:** the old WordPress and HYFIN-app policy addresses now redirect to these pages.

## Why this came up
Tarik (2026-12-01, switch day) asked for terms and a privacy policy, adapted from radiomilwaukee.org and linked in the footer, with the text kept in Payload.

**Before this, the new site had no policy pages.** The old policy addresses redirected to radiomilwaukee.org, and the app's terms address landed on the *privacy* page.

**What was at stake:** Radio Milwaukee's privacy notice says it collects no browsing data and shares nothing. That is false for the new HYFIN site, which runs:
- Google Analytics;
- Google Ad Manager sponsor messages;
- the Mailchimp newsletter;
- forms (emailed to staff through Resend);
- Funraise donations;
- Cloudflare Turnstile, the "are you a person" check on forms.

A policy that denies tracking on a site that tracks is worse than no policy.

## Options
1. **Adapt Radio Milwaukee's text and correct the facts (chosen).**
   - **Costs:** Claude wrote new sections that no lawyer has reviewed yet.
2. **Copy Radio Milwaukee's text, change only the names.**
   - **Costs:** the page would make false statements about tracking and sharing.
3. **Generate fresh policies with Termly or a lawyer.**
   - **Costs:** slower; nothing on launch day.

## What we chose and why
**Tarik chose:**
- correct the facts;
- cover both the website and the HYFIN app;
- publish today and review afterward.

**Claude drafted the text.** It kept Radio Milwaukee's structure and legal wording, and changed:
- **Privacy, sections 1, 4, 5, 6, 7 and 12:** what is collected, the named service providers, cookies, and the state-law category list.
- **Personalized ads:** Ad Manager has no non-personalized ads setting, so section 12 says Google may personalize ads, says that some state laws call this "sharing," and explains how to opt out.
- **Terms, music submissions:** Radio Milwaukee's terms assign *all* intellectual property in anything you send. For "Submit music" that would claim artists' songs. The new text: artists keep ownership and give HYFIN permission to review, play and feature their work.
- **Terms, new sections:** streaming and music, and donations (Funraise).
- **Terms, cut:** the social-account linking section. HYFIN has no public accounts.
- **Terms, scraping:** added "training AI models" to the no-scraping rule.

## What we gave up
- **No legal review before going live.** Until counsel reads the pages, they reflect Claude's reading of the code, not a lawyer's advice.
- **The "Do Not Sell or Share" question is open.** If counsel decides personalized Ad Manager ads require a dedicated opt-out link, or a switch to non-personalized ads, that work isn't done.
- **The HYFIN app is described only in general terms.** Claude didn't check what the GoodBarber app collects (push notifications, device IDs).
- **Termly's license** for reusing its generated text wasn't checked.
- **The pages drift from the code unless someone updates them.** A new tracking tool means editing the privacy page.

## How we'll know if this was right
- Counsel reviews both pages and the edits are made in Admin → Pages.
- The four old policy addresses land on the new pages. Checked 2026-12-01: all four return 200 on the right page.
- The app store listings' privacy links land on `/privacy-policy`.

## What actually happened
