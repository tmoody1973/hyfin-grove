/**
 * Pins how scripts/seed-listen.ts uploads host photos today (its private `uploadOnce`; code-health report
 * 2026-11-28, refactor #5). `uploadOnce` isn't exported and the script runs on import, so this runs the
 * whole script against a fake Payload and a fake network, and checks what reaches `payload.create`.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const payloadRef: { current: ReturnType<typeof fakePayload> | null } = { current: null };
vi.mock("@payload-config", () => ({ default: {} }));
vi.mock("payload", () => ({ getPayload: async () => payloadRef.current }));

const CADENCE = "https://cadence.nprstations.org/api/cadence/widget/61e85d0c-5f85-402a-8898-1fc1206a390a/programs";
const STAFF = "https://radiomilwaukee.org/radio-milwaukee-staff";
const NEW_PHOTO = "https://radiomilwaukee.org/photos/element.png";
const OLD_PHOTO = "https://radiomilwaukee.org/photos/anthony.jpg";

/** Fake Payload: media found by sourceUrl from `existingMedia`; no hosts or shows stored yet. */
function fakePayload(existingMedia: Record<string, number>) {
  let nextId = 100;
  return {
    find: vi.fn(async (args: { collection: string; where?: { sourceUrl?: { equals: string } } }) => {
      if (args.collection !== "media") return { docs: [] };
      const id = existingMedia[args.where!.sourceUrl!.equals];
      return { docs: id ? [{ id }] : [] };
    }),
    create: vi.fn(async () => ({ id: nextId++ })),
    update: vi.fn(async () => ({})),
  };
}

const profile = (photo: string) => `<html><head><meta property="og:image" content="${photo}"></head><body></body></html>`;

/** Fake network: Cadence, the staff page (links two hosts), their profiles, and the photos. */
function network(photo: (url: string) => Response) {
  return vi.fn(async (input: string | URL | Request) => {
    const url = String(input);
    if (url === CADENCE) return new Response(JSON.stringify([{ programName: "The Morning Blend" }]));
    if (url === STAFF)
      return new Response(
        `<a aria-label="Element Everest-Blanks" href="https://radiomilwaukee.org/people/element">E</a>` +
          `<a aria-label="Anthony Foster" href="https://radiomilwaukee.org/people/anthony">A</a>`,
      );
    if (url.endsWith("/people/element")) return new Response(profile(NEW_PHOTO));
    if (url.endsWith("/people/anthony")) return new Response(profile(OLD_PHOTO));
    if (url.startsWith("https://radiomilwaukee.org/photos/")) return photo(url);
    throw new Error(`unexpected fetch ${url}`);
  });
}

async function runScript() {
  vi.resetModules();
  await import("@/scripts/seed-listen");
}

// Warm the slow transform (jsdom) once, so a cold, busy worker doesn't time out the first test.
beforeAll(async () => {
  await import("@/lib/listen/staffPage");
}, 60_000);

beforeEach(() => {
  vi.spyOn(AbortSignal, "timeout").mockImplementation((ms: number) => ({ timeoutMs: ms }) as unknown as AbortSignal);
  vi.spyOn(process, "exit").mockImplementation((() => undefined) as never);
  vi.spyOn(console, "log").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  payloadRef.current = null;
});

const mediaCreates = (p: ReturnType<typeof fakePayload>) =>
  p.create.mock.calls.map((c) => (c as unknown[])[0] as { collection: string }).filter((a) => a.collection === "media");

// Each test re-imports the whole script (jsdom included): slow on a cold, busy worker.
describe("seed-listen host photos (uploadOnce)", { timeout: 30_000 }, () => {
  it("reuses media found by sourceUrl without fetching it, and uploads a new photo once", async () => {
    payloadRef.current = fakePayload({ [OLD_PHOTO]: 9 });
    const fetchMock = network(() => new Response(new Uint8Array([1, 2]), { headers: { "content-type": "image/png" } }));
    vi.stubGlobal("fetch", fetchMock);

    await runScript();
    const p = payloadRef.current;

    expect(p.find).toHaveBeenCalledWith({ collection: "media", where: { sourceUrl: { equals: NEW_PHOTO } }, limit: 1, depth: 0 });
    expect(p.find).toHaveBeenCalledWith({ collection: "media", where: { sourceUrl: { equals: OLD_PHOTO } }, limit: 1, depth: 0 });
    const fetched = fetchMock.mock.calls.map((c) => String(c[0]));
    expect(fetched).not.toContain(OLD_PHOTO);
    expect(fetchMock).toHaveBeenCalledWith(NEW_PHOTO, { signal: { timeoutMs: 30_000 } });
    // Filename comes from the host's name (the alt text), not the URL; always ".jpg".
    expect(mediaCreates(p)).toEqual([
      {
        collection: "media",
        data: { alt: "Element Everest-Blanks", sourceUrl: NEW_PHOTO },
        file: { data: Buffer.from([1, 2]), mimetype: "image/png", name: "element-everest-blanks.jpg", size: 2 },
      },
    ]);
    // The returned ids land on the hosts.
    const hostCreates = p.create.mock.calls.map((c) => (c as unknown[])[0] as { collection: string; data: { slug: string; photo?: number } }).filter((a) => a.collection === "hosts");
    expect(hostCreates.find((h) => h.data.slug === "element-everest-blanks")?.data.photo).toBe(100);
    expect(hostCreates.find((h) => h.data.slug === "anthony-foster")?.data.photo).toBe(9);
  });

  it("falls back to image/jpeg when the photo has no content-type", async () => {
    payloadRef.current = fakePayload({ [OLD_PHOTO]: 9 });
    vi.stubGlobal(
      "fetch",
      network(() => {
        const res = new Response(new Uint8Array([7]));
        res.headers.delete("content-type");
        return res;
      }),
    );

    await runScript();

    expect(mediaCreates(payloadRef.current)[0]).toMatchObject({ file: { mimetype: "image/jpeg", name: "element-everest-blanks.jpg", size: 1 } });
  });

  it("throws `photo HTTP <status>` on a failed photo download, which stops the script before any upload", async () => {
    payloadRef.current = fakePayload({ [OLD_PHOTO]: 9 });
    vi.stubGlobal("fetch", network(() => new Response("nope", { status: 404 })));

    await expect(runScript()).rejects.toThrow("photo HTTP 404");
    expect(payloadRef.current.create).not.toHaveBeenCalled();
  });
});
