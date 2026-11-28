import { afterEach, describe, expect, it, vi } from "vitest";
import { getNprTopic, toNprItems } from "@/lib/npr/topic";

// Made-up stories: NPR's terms say display only, don't store, and this repo is public.
const doc = (id: string, canonical: string | null, over: Record<string, unknown> = {}) => ({
  id,
  title: `Story ${id} & "more"`,
  teaser: `Teaser ${id}`,
  publishDateTime: "2026-11-13T10:00:00Z",
  webPages: canonical ? [{ href: canonical, rels: ["canonical"] }] : [],
  ...over,
});
const response = { resources: [doc("a", "https://www.npr.org/2026/11/13/a/story-a"), doc("b", null), doc("c", "https://evil.example/c"), doc("d", "https://www.npr.org/2026/11/12/d/story-d")] };
const okFetch = (async () => new Response(JSON.stringify(response), { status: 200 })) as unknown as typeof fetch;

describe("toNprItems", () => {
  it("keeps stories that link to npr.org and drops the rest", () => {
    const items = toNprItems(response.resources as never);
    expect(items.map((i) => i.id)).toEqual(["a", "d"]);
    expect(items[0]).toMatchObject({ title: 'Story a & "more"', url: "https://www.npr.org/2026/11/13/a/story-a", teaser: "Teaser a", publishedAt: "2026-11-13T10:00:00Z" });
  });
});

describe("getNprTopic", () => {
  it("reads the topic and caps the count", async () => {
    expect((await getNprTopic("1015", 1, okFetch, "token")).map((i) => i.id)).toEqual(["a"]);
  });
  it("returns [] when CDS fails, times out or there is no token", async () => {
    const fail = (async () => new Response("no", { status: 503 })) as unknown as typeof fetch;
    const boom = (async () => { throw new Error("timeout"); }) as unknown as typeof fetch;
    expect(await getNprTopic("1015", 4, fail, "token")).toEqual([]);
    expect(await getNprTopic("1015", 4, boom, "token")).toEqual([]);
    expect(await getNprTopic("1015", 4, okFetch, undefined)).toEqual([]);
  });
});


describe("getNprStory (an NPR story shown on HYFIN, never stored)", async () => {
  const { getNprStory } = await import("@/lib/npr/topic");
  const S1 = "https://organization.api.npr.org/v4/services/s1";
  const story = (over: Record<string, unknown> = {}) => ({
    ...doc("nx-s1-1", "https://www.npr.org/2026/11/13/nx-s1-1/story"),
    owners: [{ href: S1 }],
    layout: [{ href: "#/assets/p1" }],
    assets: { p1: { id: "p1", profiles: [{ href: "/v1/profiles/text" }], text: "<p>Body text</p><script>x</script>" } },
    ...over,
  });
  const answer = (resource: unknown) => (async () => new Response(JSON.stringify({ resources: resource ? [resource] : [] }), { status: 200 })) as unknown as typeof fetch;

  it("returns the story with sanitized body and its npr.org address", async () => {
    const s = await getNprStory("nx-s1-1", answer(story()), "token");
    expect(s).toMatchObject({ id: "nx-s1-1", canonicalUrl: "https://www.npr.org/2026/11/13/nx-s1-1/story", title: 'Story nx-s1-1 & "more"' });
    expect(JSON.stringify(s?.body)).toContain("Body text");
    expect(JSON.stringify(s?.body)).not.toContain("<script");
  });
  it("refuses other stations' stories, premium audio, missing npr.org links and malformed ids", async () => {
    expect(await getNprStory("nx-s1-1", answer(story({ owners: [{ href: "https://organization.api.npr.org/v4/services/s921" }] })), "token")).toBeNull();
    expect(await getNprStory("nx-s1-1", answer(story({ profiles: [{ href: "/v1/profiles/has-premium-audio" }] })), "token")).toBeNull();
    expect(await getNprStory("nx-s1-1", answer(story({ webPages: [] })), "token")).toBeNull();
    expect(await getNprStory("../etc", answer(story()), "token")).toBeNull();
    expect(await getNprStory("nx-s1-1", answer(null), "token")).toBeNull();
  });
  it("is null when CDS fails", async () => {
    const boom = (async () => { throw new Error("down"); }) as unknown as typeof fetch;
    expect(await getNprStory("nx-s1-1", boom, "token")).toBeNull();
  });
});

// Pins today's request shape so a shared CDS fetch helper can be swapped in without changing it. This path differs
// from the sync paths on purpose: Next caches the answer for 15 minutes and a page waits at most 4 seconds.
describe("NPR live reads: exact request", async () => {
  const { getNprStory } = await import("@/lib/npr/topic");
  const { NPR_OWNER } = await import("@/lib/npr/accept");
  afterEach(() => vi.restoreAllMocks());
  const LIVE = { headers: { Authorization: "Bearer token" }, next: { revalidate: 900 }, signal: expect.any(AbortSignal) };
  const parts = (u: unknown) => {
    const url = new URL(String(u));
    return [`${url.origin}${url.pathname}`, [...url.searchParams]];
  };
  const EP = "https://content.api.npr.org/v1/documents";
  const story = { ...doc("nx-s1-1", "https://www.npr.org/2026/11/13/nx-s1-1/story"), owners: [{ href: NPR_OWNER }], bylines: [{ href: "#/assets/b1" }], assets: { b1: { id: "b1", bylineDocuments: [{ href: "/v1/documents/nx-s1-9" }] } } };
  const reply = (resources: unknown[]) => new Response(JSON.stringify({ resources }));

  it("getNprTopic: documents endpoint, bearer token, cached 15 minutes, one 4 s timeout", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const fetchImpl = vi.fn<typeof fetch>(async () => reply([]));
    await getNprTopic("1015", 4, fetchImpl as never, "token");
    expect(fetchImpl.mock.calls.map(([u]) => parts(u))).toEqual([[EP, [["collectionIds", "1015"], ["ownerHrefs", NPR_OWNER], ["profileIds", "story"], ["sort", "publishDateTime:desc"], ["limit", "8"]]]]);
    expect(fetchImpl.mock.calls[0]).toEqual([expect.any(String), LIVE]);
    expect(timeout.mock.calls).toEqual([[4000]]);
  });
  it("getNprTopic: a reply with no resources list is []", async () => {
    expect(await getNprTopic("1015", 4, (async () => new Response("{}")) as never, "token")).toEqual([]);
  });
  it("getNprStory: the story, then its bylines, each cached 15 minutes with one 4 s timeout", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    let n = 0;
    const fetchImpl = vi.fn<typeof fetch>(async () => reply(n++ === 0 ? [story] : [{ id: "nx-s1-9", title: "A Reporter" }]));
    expect(await getNprStory("nx-s1-1", fetchImpl as never, "token")).toMatchObject({ id: "nx-s1-1", byline: "A Reporter" });
    expect(fetchImpl.mock.calls.map(([u]) => parts(u))).toEqual([
      [EP, [["ids", "nx-s1-1"], ["limit", "1"]]],
      [EP, [["ids", "nx-s1-9"], ["limit", "1"]]],
    ]);
    for (const call of fetchImpl.mock.calls) expect(call).toEqual([expect.any(String), LIVE]);
    expect(timeout.mock.calls).toEqual([[4000], [4000]]);
  });
  it("getNprStory: an error status is null; a failed byline lookup still serves the story", async () => {
    expect(await getNprStory("nx-s1-1", (async () => new Response("", { status: 503 })) as never, "token")).toBeNull();
    let n = 0;
    const bylineDown = (async () => (n++ === 0 ? reply([story]) : new Response("", { status: 503 }))) as never;
    expect(await getNprStory("nx-s1-1", bylineDown, "token")).toMatchObject({ id: "nx-s1-1" });
  });
});
