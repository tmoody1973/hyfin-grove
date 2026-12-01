import { describe, expect, it } from "vitest";
import { gaEventName, gaParams, pageGroup } from "@/lib/analytics/ga";
import { listenFlush, listenStep, newListenClock, type ListenClock } from "@/lib/analytics/listen";

const MIN = 60_000;

describe("GA4 event names: the Vercel names in GA's lower_snake style (decision 022)", () => {
  it("converts every shape of name", () => {
    expect(gaEventName("Listen Start")).toBe("listen_start");
    expect(gaEventName("Listen 5 Min")).toBe("listen_5_min");
    expect(gaEventName("Donation Complete")).toBe("donation_complete");
    expect(gaEventName("Song Preview Play")).toBe("song_preview_play");
  });
});

describe("GA4 parameters", () => {
  it("a donation carries value and currency, so GA totals revenue; utm tags are dropped (GA reads them from the URL)", () => {
    expect(gaParams("Donation Complete", { plan: "$10/mo", tier: "member", frequency: "monthly", amount: 10, utm_source: "email", utm_campaign: "gt" })).toEqual({
      plan: "$10/mo",
      tier: "member",
      frequency: "monthly",
      value: 10,
      currency: "USD",
    });
  });
  it("a donation without a known amount sends no value (never a made-up 0)", () => {
    expect(gaParams("Donation Complete", { plan: "Other", tier: "member", frequency: "one-time", amount: null })).toEqual({ plan: "Other", tier: "member", frequency: "one-time" });
  });
  it("a ticket click's event title goes as `ticket` (GA reserves names around `event`)", () => {
    expect(gaParams("Ticket Click", { event: "Black Joy Fest", from: "events" })).toEqual({ ticket: "Black Joy Fest", from: "events" });
  });
  it("newsletter signups keep placement and result, minus utm tags", () => {
    expect(gaParams("Newsletter Signup", { from: "footer", result: "new", utm_source: "ig" })).toEqual({ from: "footer", result: "new" });
  });
  it("other events pass through unchanged", () => {
    expect(gaParams("Listen End", { show: "Morning Mix", from: "header-player", app: false, minutes: 12.5 })).toEqual({ show: "Morning Mix", from: "header-player", app: false, minutes: 12.5 });
  });
});

describe("pageGroup: the section (GA content group) and show of a page, for audience-by-section reports", () => {
  it("top sections", () => {
    expect(pageGroup("/")).toEqual({ content_group: "Home" });
    expect(pageGroup("/music/some-story")).toEqual({ content_group: "Music" });
    expect(pageGroup("/listen/playlist")).toEqual({ content_group: "Listen" });
    expect(pageGroup("/support")).toEqual({ content_group: "Support" });
  });
  it("a show page also names its show", () => {
    expect(pageGroup("/shows/the-morning-mix")).toEqual({ content_group: "Shows", show: "the-morning-mix" });
    expect(pageGroup("/shows")).toEqual({ content_group: "Shows" });
  });
});

describe("listenFlush: minutes actually played since the last report (Listen End)", () => {
  const play = (steps: Array<["playing" | "stopped" | "tick", number]>): ListenClock =>
    steps.reduce((c, [ev, t]) => listenStep(c, ev, t)[0], newListenClock());

  it("reports the minutes played, then nothing more for the same stretch", () => {
    const c = play([["playing", 0], ["stopped", 12 * MIN + 30_000]]);
    const [after, minutes] = listenFlush(c, 13 * MIN);
    expect(minutes).toBe(12.5);
    expect(listenFlush(after, 20 * MIN)[1]).toBe(0);
  });
  it("counts the stretch still playing (a page closing, or the show changing mid-listen)", () => {
    const c = play([["playing", 0]]);
    const [after, minutes] = listenFlush(c, 30 * MIN);
    expect(minutes).toBe(30);
    // the listen goes on: the next report holds only what came after
    expect(listenFlush(listenStep(after, "stopped", 45 * MIN)[0], 46 * MIN)[1]).toBe(15);
  });
  it("a new listen after a long pause reports only its own minutes", () => {
    const c = play([["playing", 0], ["stopped", 3 * MIN]]);
    const [flushed] = listenFlush(c, 4 * MIN);
    const again = listenStep(listenStep(flushed, "playing", 10 * MIN)[0], "stopped", 14 * MIN)[0];
    expect(listenFlush(again, 15 * MIN)[1]).toBe(4);
  });
  it("nothing played: 0", () => {
    expect(listenFlush(newListenClock(), 5 * MIN)[1]).toBe(0);
  });
});
