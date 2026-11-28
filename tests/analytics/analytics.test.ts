import { describe, expect, it } from "vitest";
import { listenStep, newListenClock, type ListenSignal } from "@/lib/analytics/listen";
import { clickEvent } from "@/lib/analytics/clicks";
import { cleanAnalyticsUrl } from "@/lib/analytics/url";
import { utmFromSearch } from "@/lib/analytics/utm";
import { storySource } from "@/lib/analytics/events";
import { giftAmount, planFrequency, PLANS } from "@/lib/support";

const MIN = 60_000;
const run = (steps: Array<["playing" | "stopped" | "tick", number]>) => {
  let clock = newListenClock();
  const out: ListenSignal[] = [];
  for (const [ev, t] of steps) {
    const [next, signals] = listenStep(clock, ev, t);
    clock = next;
    out.push(...signals);
  }
  return out;
};

describe("listening clock: starts and the 5- and 30-minute marks", () => {
  it("a start, then 5 and 30 minutes of continuous play, each once", () => {
    expect(run([["playing", 0], ["tick", 4 * MIN], ["tick", 5 * MIN], ["tick", 6 * MIN], ["tick", 30 * MIN], ["tick", 40 * MIN]])).toEqual([
      { type: "start" },
      { type: "milestone", minutes: 5 },
      { type: "milestone", minutes: 30 },
    ]);
  });
  it("a short pause (under a minute) continues the same listen; only playing time counts", () => {
    expect(run([["playing", 0], ["stopped", 3 * MIN], ["playing", 3 * MIN + 30_000], ["tick", 4 * MIN + 30_000], ["tick", 5 * MIN + 30_000]])).toEqual([
      { type: "start" },
      { type: "milestone", minutes: 5 },
    ]);
  });
  it("a long pause starts a new listen, counted from zero", () => {
    expect(run([["playing", 0], ["stopped", 3 * MIN], ["playing", 10 * MIN], ["tick", 13 * MIN], ["tick", 15 * MIN]])).toEqual([
      { type: "start" },
      { type: "start" },
      { type: "milestone", minutes: 5 },
    ]);
  });
  it("a mark crossed just before stopping still counts; ticks while stopped add nothing; repeated 'playing' is ignored", () => {
    expect(run([["playing", 0], ["playing", MIN], ["stopped", 5 * MIN + 1], ["tick", 40 * MIN]])).toEqual([{ type: "start" }, { type: "milestone", minutes: 5 }]);
  });
});

describe("clickEvent: which link clicks are events", () => {
  const site = "https://hyfin.org";
  it("a link to /support is a Support Click, with where it was", () => {
    expect(clickEvent({ href: "https://hyfin.org/support", origin: site, page: "/music/x", from: "header" })).toEqual({ name: "Support Click", props: { from: "header" } });
    expect(clickEvent({ href: "https://hyfin.org/support?x=1", origin: site, page: "/", from: null })).toEqual({ name: "Support Click", props: { from: "home" } });
  });
  it("not when already on /support (a link within the page)", () => {
    expect(clickEvent({ href: "https://hyfin.org/support#ways-in", origin: site, page: "/support", from: null })).toBeNull();
  });
  it("Spotify and Apple Music links are Song Link Clicks", () => {
    expect(clickEvent({ href: "https://open.spotify.com/track/abc", origin: site, page: "/listen/playlist", from: null })).toEqual({ name: "Song Link Click", props: { service: "spotify", from: "playlist" } });
    expect(clickEvent({ href: "https://music.apple.com/us/song/x/1", origin: site, page: "/", from: "on-air-card" })).toEqual({ name: "Song Link Click", props: { service: "apple-music", from: "on-air-card" } });
  });
  it("a marked ticket link is a Ticket Click, with the event's name (cut to 100 characters)", () => {
    expect(clickEvent({ href: "https://tickets.example/x", origin: site, page: "/events", from: "events", ticket: "Tems at the Rave" })).toEqual({ name: "Ticket Click", props: { event: "Tems at the Rave", from: "events" } });
    expect((clickEvent({ href: "https://t.example", origin: site, page: "/", from: null, ticket: "x".repeat(300) })?.props as { event: string }).event).toHaveLength(100);
  });
  it("other links are not events", () => {
    expect(clickEvent({ href: "https://hyfin.org/music", origin: site, page: "/", from: null })).toBeNull();
    expect(clickEvent({ href: "not a url", origin: site, page: "/", from: null })).toBeNull();
  });
});

describe("cleanAnalyticsUrl: what page addresses Vercel sees", () => {
  it("drops staff and API pages", () => {
    for (const p of ["/admin", "/admin/collections/posts", "/staff/events", "/api/site-search?q=x"]) expect(cleanAnalyticsUrl(`https://hyfin.org${p}`)).toBeNull();
  });
  it("strips query text (search words), keeping only utm_ campaign tags", () => {
    expect(cleanAnalyticsUrl("https://hyfin.org/search?q=my+private+words&kind=story")).toBe("https://hyfin.org/search");
    expect(cleanAnalyticsUrl("https://hyfin.org/?utm_source=newsletter&utm_campaign=gt&fbclid=1")).toBe("https://hyfin.org/?utm_source=newsletter&utm_campaign=gt");
  });
  it("leaves ordinary pages alone, and drops anything it can't read", () => {
    expect(cleanAnalyticsUrl("https://hyfin.org/music/kendrick-gnx")).toBe("https://hyfin.org/music/kendrick-gnx");
    expect(cleanAnalyticsUrl("::")).toBeNull();
  });
});

describe("campaign tags", () => {
  it("reads utm_source and utm_campaign from a landing address, lower-cased and trimmed to 100", () => {
    expect(utmFromSearch("?utm_source=Newsletter&utm_campaign=Giving-Tuesday&utm_medium=email")).toEqual({ utm_source: "newsletter", utm_campaign: "giving-tuesday" });
    expect(utmFromSearch("?utm_source=x")).toEqual({ utm_source: "x" });
    expect(utmFromSearch("?q=1")).toBeNull();
    expect(utmFromSearch(`?utm_source=${"a".repeat(300)}`)?.utm_source).toHaveLength(100);
  });
});

describe("storySource: whose story it is", () => {
  it("NPR, Radio Milwaukee (CDS/station), or HYFIN", () => {
    expect([storySource("npr"), storySource("cds"), storySource("station"), storySource("wordpress"), storySource(null)]).toEqual(["npr", "radio-milwaukee", "radio-milwaukee", "hyfin", "hyfin"]);
  });
});

describe("giftAmount: the amount for Donation Complete", () => {
  const plan = PLANS[0];
  it("Funraise's reported amount when it gives one, else the plan's listed amount", () => {
    expect(giftAmount({ amount: 25 }, plan)).toBe(25);
    expect(giftAmount({ donation: { amount: "40.00" } }, plan)).toBe(40);
    expect(giftAmount({}, plan)).toBe(plan.amount);
    expect(giftAmount({ amount: -5 }, plan)).toBe(plan.amount);
    expect(giftAmount(null, { ...plan, amount: undefined })).toBe(10); // no amount: the "$10 / month" label
  });
});

describe("plans set in the admin (ids like member-0, only a price label)", () => {
  const adminPlan = (price: string) => ({ id: "member-0", tier: "member" as const, name: "HYFIN Member", price, formId: 1, fallbackUrl: "x", donateLabel: "Donate" });
  it("frequency comes from the price label", () => {
    expect(planFrequency(adminPlan("$10 / month"))).toBe("monthly");
    expect(planFrequency(adminPlan("$120/yr"))).toBe("yearly");
    expect(planFrequency(adminPlan("$1,000 per year"))).toBe("yearly");
    expect(planFrequency(adminPlan("$50"))).toBe("one-time");
    expect(planFrequency({ ...adminPlan("anything"), frequency: "m" })).toBe("monthly");
  });
  it("amount falls back to the number in the price label", () => {
    expect(giftAmount({}, adminPlan("$1,000 / year"))).toBe(1000);
    expect(giftAmount({}, adminPlan("$84 / month"))).toBe(84);
    expect(giftAmount({}, adminPlan("Pay what you can"))).toBeNull();
  });
});
