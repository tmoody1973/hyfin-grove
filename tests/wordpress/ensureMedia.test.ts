/**
 * Pins what `ensureMedia` does today (code-health report 2026-11-28, refactor #5), so a shared
 * find-or-upload helper can replace its body without changing behavior.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@payload-config", () => ({ default: {} }));

const { ensureMedia } = await import("@/lib/wordpress/importPost");

const URL_ = "https://hyfin.org/wp-content/uploads/2024/04/IMG_9206.jpg";

function fakePayload(existing: Array<{ id: number }> = []) {
  return {
    find: vi.fn(async () => ({ docs: existing })),
    create: vi.fn(async () => ({ id: 77 })),
  };
}

const stats = () => ({ uploaded: 0, reused: 0, failed: [] as string[] });

beforeEach(() => {
  vi.spyOn(AbortSignal, "timeout").mockImplementation((ms: number) => ({ timeoutMs: ms }) as unknown as AbortSignal);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("ensureMedia", () => {
  it("reuses a Media doc found by sourceUrl, without fetching", async () => {
    const payload = fakePayload([{ id: 5 }]);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const s = stats();

    const id = await ensureMedia(payload as never, URL_, "Alt", s, vi.fn());

    expect(id).toBe(5);
    expect(payload.find).toHaveBeenCalledWith({ collection: "media", where: { sourceUrl: { equals: URL_ } }, limit: 1, depth: 0 });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(payload.create).not.toHaveBeenCalled();
    expect(s).toEqual({ uploaded: 0, reused: 1, failed: [] });
  });

  it("downloads with a 60s timeout and uploads with the URL's file name and content-type", async () => {
    const payload = fakePayload();
    const fetchMock = vi.fn(async () => new Response(new Uint8Array([1, 2, 3]), { headers: { "content-type": "image/png" } }));
    vi.stubGlobal("fetch", fetchMock);
    const s = stats();

    const id = await ensureMedia(payload as never, URL_, "Alt text", s, vi.fn());

    expect(id).toBe(77);
    expect(fetchMock).toHaveBeenCalledWith(URL_, { signal: { timeoutMs: 60_000 } });
    expect(payload.create).toHaveBeenCalledWith({
      collection: "media",
      data: { alt: "Alt text", sourceUrl: URL_ },
      file: { data: Buffer.from([1, 2, 3]), mimetype: "image/png", name: "IMG_9206.jpg", size: 3 },
    });
    expect(s).toEqual({ uploaded: 1, reused: 0, failed: [] });
  });

  it("falls back to application/octet-stream and decodes nothing in the file name", async () => {
    const payload = fakePayload();
    const url = "https://hyfin.org/wp-content/uploads/2024/04/My%20Photo.webp?ver=2";
    const res = new Response(new Uint8Array([9]));
    res.headers.delete("content-type");
    vi.stubGlobal("fetch", vi.fn(async () => res));

    await ensureMedia(payload as never, url, "Alt", stats(), vi.fn());

    expect(payload.create).toHaveBeenCalledWith({
      collection: "media",
      data: { alt: "Alt", sourceUrl: url },
      file: { data: Buffer.from([9]), mimetype: "application/octet-stream", name: "My%20Photo.webp", size: 1 },
    });
  });

  it("returns null, records the URL and logs a warning on a failed download (no upload)", async () => {
    const payload = fakePayload();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("gone", { status: 404 })));
    const log = vi.fn();
    const s = stats();

    const id = await ensureMedia(payload as never, URL_, "Alt", s, log);

    expect(id).toBeNull();
    expect(payload.create).not.toHaveBeenCalled();
    expect(s).toEqual({ uploaded: 0, reused: 0, failed: [URL_] });
    expect(log).toHaveBeenCalledWith(`warning: image skipped (HTTP 404): ${URL_}`);
  });

  it("returns null the same way when fetch itself throws (timeout, DNS)", async () => {
    const payload = fakePayload();
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("The operation was aborted due to timeout"); }));
    const log = vi.fn();
    const s = stats();

    expect(await ensureMedia(payload as never, URL_, "Alt", s, log)).toBeNull();
    expect(s.failed).toEqual([URL_]);
    expect(log).toHaveBeenCalledWith(`warning: image skipped (The operation was aborted due to timeout): ${URL_}`);
  });

  it("returns null the same way when the upload itself fails", async () => {
    const payload = fakePayload();
    payload.create.mockRejectedValueOnce(new Error("blob down"));
    vi.stubGlobal("fetch", vi.fn(async () => new Response(new Uint8Array([1]), { headers: { "content-type": "image/jpeg" } })));
    const log = vi.fn();
    const s = stats();

    expect(await ensureMedia(payload as never, URL_, "Alt", s, log)).toBeNull();
    expect(s).toEqual({ uploaded: 0, reused: 0, failed: [URL_] });
    expect(log).toHaveBeenCalledWith(`warning: image skipped (blob down): ${URL_}`);
  });
});
