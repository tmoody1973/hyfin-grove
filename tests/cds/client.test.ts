import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchBylineNames, fetchByIds, fetchScopedDocuments } from "@/lib/cds/client";
import { HYFIN_OWNER, SCOPE_COLLECTION_IDS } from "@/lib/cds/scope";

const page = (ids: string[]) => new Response(JSON.stringify({ resources: ids.map((id) => ({ id })) }));

describe("CDS client", () => {
  it("pages until a short page and drops WordPress copies", async () => {
    const full = Array.from({ length: 100 }, (_, i) => `g-s921-${i}`);
    const fetchImpl = vi.fn().mockResolvedValueOnce(page([...full.slice(0, 99), "hyfin-9"])).mockResolvedValueOnce(page(["g-s921-500"]));
    const docs = await fetchScopedDocuments("t", fetchImpl);
    expect(docs.map((d) => d.id)).toEqual([...full.slice(0, 99), "g-s921-500"]);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const firstUrl = String(fetchImpl.mock.calls[0][0]);
    expect(firstUrl).toContain("collectionIds=g-s921-16131%2Cg-s921-13049");
    expect(firstUrl).toContain("excludedProfileIds=has-premium-audio");
  });
  it("fails loudly on an error status", async () => {
    await expect(fetchScopedDocuments("t", vi.fn().mockResolvedValue(new Response("no", { status: 401 })))).rejects.toThrow(/401/);
  });
  it("gives every request a timeout, so one stalled call cannot hold the 15-minute cron", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const fetchImpl = vi.fn().mockResolvedValue(page([]));
    await fetchScopedDocuments("t", fetchImpl);
    expect(timeout).toHaveBeenCalledWith(10_000);
    expect(fetchImpl.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
    timeout.mockRestore();
  });
  it("reports which stored ids CDS still has", async () => {
    const still = await fetchByIds("t", ["a", "b"], vi.fn().mockResolvedValue(page(["a"])));
    expect([...still]).toEqual(["a"]);
  });
  it("treats a story that became premium as gone (premium may not be stored)", async () => {
    const res = new Response(JSON.stringify({ resources: [{ id: "a", profiles: [{ href: "/v1/profiles/has-premium-audio" }] }, { id: "b" }] }));
    expect([...(await fetchByIds("t", ["a", "b"], vi.fn().mockResolvedValue(res)))]).toEqual(["b"]);
  });
  it("asks for the whole id batch (CDS returns only 20 per request by default)", async () => {
    const ids = Array.from({ length: 30 }, (_, i) => `g-s921-${i}`);
    const byIds = vi.fn().mockResolvedValue(page([]));
    await fetchByIds("t", ids, byIds);
    expect(String(byIds.mock.calls[0][0])).toContain("limit=50");
    const names = vi.fn().mockResolvedValue(page([]));
    await fetchBylineNames("t", ids, names);
    expect(String(names.mock.calls[0][0])).toContain("limit=50");
  });
  it("names a biography CDS no longer serves from the known list (Paula Lovo's 404s)", async () => {
    const names = await fetchBylineNames("t", ["g-s921-3488"], vi.fn().mockResolvedValue(page([])));
    expect(names.get("g-s921-3488")).toBe("Paula Lovo");
  });
});

// Pins today's request and error shape so a shared CDS fetch helper can be swapped in without changing either.
describe("CDS client: exact request and error", () => {
  afterEach(() => vi.restoreAllMocks());
  const NO_STORE = { headers: { Authorization: "Bearer t" }, cache: "no-store", signal: expect.any(AbortSignal) };
  const parts = (u: unknown) => {
    const url = new URL(String(u));
    return [`${url.origin}${url.pathname}`, [...url.searchParams]];
  };

  it("every call: documents endpoint, bearer token, never cached, one 10 s timeout", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const fetchImpl = vi.fn<typeof fetch>(async () => page([]));
    await fetchScopedDocuments("t", fetchImpl);
    await fetchByIds("t", ["a", "b"], fetchImpl);
    await fetchBylineNames("t", ["c"], fetchImpl);
    expect(fetchImpl.mock.calls.map(([u]) => parts(u))).toEqual([
      ["https://content.api.npr.org/v1/documents", [["ownerHrefs", HYFIN_OWNER], ["collectionIds", SCOPE_COLLECTION_IDS.join(",")], ["profileIds", "story"], ["excludedProfileIds", "has-premium-audio"], ["sort", "publishDateTime:desc"], ["limit", "100"], ["offset", "0"]]],
      ["https://content.api.npr.org/v1/documents", [["ids", "a,b"], ["limit", "50"]]],
      ["https://content.api.npr.org/v1/documents", [["ids", "c"], ["limit", "50"]]],
    ]);
    for (const call of fetchImpl.mock.calls) expect(call).toEqual([expect.any(String), NO_STORE]);
    expect(timeout.mock.calls).toEqual([[10_000], [10_000], [10_000]]);
  });
  it("an error status throws with the status and its text", async () => {
    const refused = vi.fn(async () => new Response("no", { status: 401, statusText: "Unauthorized" }));
    await expect(fetchScopedDocuments("t", refused)).rejects.toThrow(new Error("CDS request failed: 401 Unauthorized"));
    await expect(fetchByIds("t", ["a"], refused)).rejects.toThrow(new Error("CDS request failed: 401 Unauthorized"));
    await expect(fetchBylineNames("t", ["a"], refused)).rejects.toThrow(new Error("CDS request failed: 401 Unauthorized"));
  });
  it("a reply with no resources list reads as no documents", async () => {
    expect(await fetchScopedDocuments("t", vi.fn().mockResolvedValue(new Response("{}")))).toEqual([]);
  });
});
