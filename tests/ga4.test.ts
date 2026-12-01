import { describe, expect, it } from "vitest";
import { GA4_MEASUREMENT_ID, isCanonicalHost } from "@/lib/seoHosts";

describe("GA4 on hyfin.org only (GA migration plan, step A)", () => {
  it("keeps the WordPress-era stream, so the property's history continues (property 304846646)", () => {
    expect(GA4_MEASUREMENT_ID).toBe("G-73WVCRFR02");
  });
  it("loads on hyfin.org and www.hyfin.org; never on vercel.app, beta, previews or localhost", () => {
    expect(["hyfin.org", "www.hyfin.org", "HYFIN.ORG"].every(isCanonicalHost)).toBe(true);
    expect(["hyfin-grove.vercel.app", "beta.hyfin.org", "hyfin-grove-abc-tmoody1973s-projects.vercel.app", "localhost", "hyfin.org.evil.example"].some(isCanonicalHost)).toBe(false);
  });
});
