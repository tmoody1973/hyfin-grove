import { describe, expect, it } from "vitest";
import { focalPosition } from "@/lib/media/focal";

describe("focalPosition: where a square crop sits so the focal point stays in frame", () => {
  it("pulls a tall portrait's crop up to a face near the top", () => {
    // Britt: 2400 × 2999, face at 26% down. The square shows 80% of the height; the face's centre needs the top.
    expect(focalPosition({ width: 2400, height: 2999, focalX: 51, focalY: 26 })).toBe("50% 0%");
  });
  it("moves part way when the focal point is between the middle and the edge", () => {
    // 3:4 portrait, focal 40% down: crop top at 40% − 37.5% = 2.5% of the height, out of the 25% it can move → 10%.
    expect(focalPosition({ width: 300, height: 400, focalX: 50, focalY: 40 })).toBe("50% 10%");
  });
  it("slides a wide photo's crop sideways and leaves the height alone", () => {
    // 4:3 landscape, focal 75% across: left edge at 75% − 37.5% = 37.5%, out of 25% it can move → clamped to 100%.
    expect(focalPosition({ width: 400, height: 300, focalX: 75, focalY: 10 })).toBe("100% 50%");
  });
  it("is centre for a centred focal point", () => {
    expect(focalPosition({ width: 2400, height: 3000, focalX: 50, focalY: 50 })).toBe("50% 50%");
  });
  it("gives nothing to go on without sizes or a focal point (the browser then centres)", () => {
    expect(focalPosition(null)).toBeUndefined();
    expect(focalPosition({ width: null, height: 300, focalX: 50, focalY: 50 })).toBeUndefined();
    expect(focalPosition({ width: 300, height: 300, focalX: null, focalY: null })).toBeUndefined();
  });
});
