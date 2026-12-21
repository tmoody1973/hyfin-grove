import { beforeEach, describe, expect, it, vi } from "vitest";

// A plain function behind the mock, not vi.fn(): vitest 5 records a vi.fn() that throws and reports it as a test
// error even when the code under test catches it, which is exactly what the last test needs to do.
let calls: string[] = [];
let behavior: (path: string) => void = () => undefined;
vi.mock("next/cache", () => ({
  revalidatePath: (path: string) => {
    calls.push(path);
    behavior(path);
  },
}));

import { refreshStoryPages, storyPaths } from "@/lib/revalidateStory";

beforeEach(() => {
  calls = [];
  behavior = () => undefined;
});

describe("storyPaths", () => {
  it("builds the public address of a story", () => {
    expect(storyPaths({ category: "music", slug: "new-album" })).toEqual(["/music/new-album"]);
  });

  it("covers both addresses when the slug or category changed", () => {
    expect(storyPaths({ category: "culture", slug: "b" }, { category: "music", slug: "a" })).toEqual(["/culture/b", "/music/a"]);
  });

  it("lists an address once when nothing about it changed", () => {
    expect(storyPaths({ category: "music", slug: "a" }, { category: "music", slug: "a" })).toEqual(["/music/a"]);
  });

  it("skips docs that are missing or incomplete", () => {
    expect(storyPaths(null, undefined, {}, { category: "music" }, { slug: "x" })).toEqual([]);
  });

  it("encodes slugs the way the page address does", () => {
    expect(storyPaths({ category: "milwaukee", slug: "a b" })).toEqual(["/milwaukee/a%20b"]);
  });
});

describe("refreshStoryPages", () => {
  it("refreshes every address", () => {
    refreshStoryPages({ category: "music", slug: "a" }, { category: "music", slug: "old" });
    expect(calls).toEqual(["/music/a", "/music/old"]);
  });

  it("never throws, so a save outside the web server (a script) still works", () => {
    behavior = () => {
      throw new Error("Invariant: static generation store missing");
    };
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(() => refreshStoryPages({ category: "music", slug: "a" })).not.toThrow();
    expect(calls).toEqual(["/music/a"]);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});
