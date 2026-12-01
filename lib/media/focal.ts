type Focal = { width?: number | null; height?: number | null; focalX?: number | null; focalY?: number | null };

/**
 * CSS `object-position` that keeps a photo's focal point in frame when `object-cover` crops it to a box of
 * `boxAspect` (width / height; 1 = square). Staff set the focal point in Admin → Media (Payload's focalX/focalY,
 * percent of width and height). Without sizes or a focal point it returns nothing, and the browser centres.
 */
export function focalPosition(m: Focal | null | undefined, boxAspect = 1): string | undefined {
  if (!m?.width || !m.height || m.focalX == null || m.focalY == null) return undefined;
  // `shown` is the fraction of the cropped side the box can show; the result is how far the crop slides (0–100%).
  const along = (focal: number, shown: number) => {
    if (shown >= 1) return 50;
    const start = focal / 100 - shown / 2;
    return Math.round(Math.min(1, Math.max(0, start / (1 - shown))) * 100);
  };
  const aspect = m.width / m.height;
  return aspect > boxAspect ? `${along(m.focalX, boxAspect / aspect)}% 50%` : `50% ${along(m.focalY, aspect / boxAspect)}%`;
}
