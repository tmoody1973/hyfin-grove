import { expect, test, type Page } from "@playwright/test";

/**
 * Vercel Web Analytics on a real deployment (decision 021): what actually leaves the browser. Previews only, and on
 * desktop only, so each deploy adds a couple of test page views to preview data and none to production.
 */
const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
test.beforeEach(async ({ page }, info) => {
  test.skip(!/preview/i.test(process.env.DEPLOY_ENV ?? ""), "preview deployments only");
  test.skip(info.project.name !== "desktop", "desktop only");
  // Vercel's script sends nothing when navigator.webdriver is set (it skips automated browsers, so bots and test runs
  // never count). This test exists to see what it sends, so it presents as an ordinary browser, on previews only.
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false }));
  if (bypass) await page.goto(`/?x-vercel-protection-bypass=${encodeURIComponent(bypass)}&x-vercel-set-bypass-cookie=true`);
});

type Sent = { o?: string; en?: string; ed?: Record<string, unknown> };
const sent = (page: Page, kind: "view" | "event"): Sent[] => {
  const out: Sent[] = [];
  page.on("request", (r) => {
    // On Vercel the script lives under a random path (e.g. /183b13310b95eb12/view, so ad blockers can't spot it), not
    // the documented /_vercel/insights/: match a POST to this site ending in /view or /event.
    const url = new URL(r.url());
    if (r.method() !== "POST" || url.origin !== new URL(page.url() || r.url()).origin || !url.pathname.endsWith(`/${kind}`)) return;
    try {
      out.push(JSON.parse(r.postData() ?? "{}") as Sent);
    } catch {
      out.push({});
    }
  });
  return out;
};

test("one page view per page load, without the words people search for", async ({ page }) => {
  const views = sent(page, "view");
  await page.goto("/search?q=private+words&utm_source=e2e");
  await expect.poll(() => views.length, { timeout: 20_000 }).toBeGreaterThan(0);
  await page.waitForTimeout(3_000); // a duplicate would have arrived by now
  expect(views).toHaveLength(1);
  expect(views[0].o).not.toContain("private");
  expect(views[0].o).toContain("utm_source=e2e");
});

test("a click on Support in the header is a Support Click from the header", async ({ page }) => {
  await page.goto("/listen/playlist");
  const events = sent(page, "event");
  await page.locator('header a[href="/support"]').first().click();
  await expect.poll(() => events.find((e) => e.en === "Support Click")?.ed, { timeout: 20_000 }).toEqual({ from: "header" });
});
