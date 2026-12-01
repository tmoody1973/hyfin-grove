import { describe, expect, it } from "vitest";
import { isWordPressCopy, mapByCollections, SCOPE_COLLECTION_IDS } from "@/lib/cds/scope";

describe("HYFIN CDS scope", () => {
  it("recognizes WordPress copies by their hyfin- id", () => {
    expect(isWordPressCopy("hyfin-440659")).toBe(true);
    expect(isWordPressCopy("g-s921-17816")).toBe(false);
  });
  it("covers the HYFIN tag and the six HYFIN series, not DJ Takeover", () => {
    expect([...SCOPE_COLLECTION_IDS].sort()).toEqual(["g-s921-13049", "g-s921-16131", "g-s921-18115", "g-s921-18893", "g-s921-3487", "g-s921-4638", "g-s921-8151"]);
  });
  it("files New Music Monday and Sounds Abound under their shows (Tarik, 2026-12-01)", () => {
    // Collections as CDS sent them on the Nov 23 and Nov 30 stories.
    expect(mapByCollections(["g-s921-4166", "g-s921-16131", "g-s921-18115", "1177668263", "319418027"])).toEqual({ category: "music", showSlug: "new-music-mondays", showName: "New Music Mondays" });
    expect(mapByCollections(["g-s921-16131", "g-s921-18893", "1238057270", "319418027"])).toEqual({ category: "music", showSlug: "sounds-abound", showName: "Sounds Abound" });
  });
  it("does not map the broad New Music topic (it also holds 88Nine's album lists)", () => {
    expect(mapByCollections(["g-s921-4166", "g-s921-16131"])).toBeNull();
  });
  it("maps a series even when the HYFIN tag is also present", () => {
    expect(mapByCollections(["g-s921-16131", "g-s921-13049"])).toEqual({ category: "music", showSlug: "ladies-first", showName: "Ladies First" });
  });
  it("files Rhythm Lab episodes under the Rhythm Lab Radio show", () => {
    expect(mapByCollections(["g-s921-4638", "g-s921-16131"])).toEqual({ category: "music", showSlug: "rhythm-lab-radio", showName: "Rhythm Lab Radio" });
  });
  it("leaves tag-only stories to Jev", () => {
    expect(mapByCollections(["g-s921-16131", "319418027"])).toBeNull();
  });
  it("does not map DJ Takeover", () => {
    expect(mapByCollections(["g-s921-1281"])).toBeNull();
  });
});
