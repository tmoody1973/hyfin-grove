import { revalidatePath } from "next/cache";
import { postPath } from "./postPath";
import type { Category } from "./taxonomy";

type Addressable = { category?: Category | null; slug?: string | null } | null | undefined;

/** The public address of each story given, once each. Pass the saved doc and its previous version: a changed slug or category leaves a stale copy at the old address. */
export function storyPaths(...docs: Addressable[]): string[] {
  const paths = docs.flatMap((d) => (d?.category && d.slug ? [postPath({ category: d.category, slug: d.slug })] : []));
  return [...new Set(paths)];
}

/**
 * Drop the cached copy of these stories so the next visitor gets the saved version. Story pages are cached for
 * minutes (app/(frontend)/[category]/[slug]/page.tsx); this makes an edit show at once instead of waiting.
 * Never throws: revalidatePath only works inside the web server, and a script saving a post must still succeed.
 */
export function refreshStoryPages(...docs: Addressable[]): void {
  for (const path of storyPaths(...docs)) {
    try {
      revalidatePath(path);
    } catch (err) {
      console.warn(`[revalidate] could not refresh ${path}:`, err instanceof Error ? err.message : err);
    }
  }
}
