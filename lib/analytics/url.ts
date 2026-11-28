/**
 * Page addresses as Vercel Web Analytics records them (decision 021): staff and API pages are dropped, and query
 * text is removed (it can hold the words people search for), keeping only utm_ campaign tags. null = don't record.
 */
const PRIVATE = /^\/(admin|staff|api)(\/|$)/;

export function cleanAnalyticsUrl(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (PRIVATE.test(url.pathname)) return null;
  const kept = new URLSearchParams([...url.searchParams].filter(([k]) => k.startsWith("utm_")));
  const q = kept.toString();
  return `${url.origin}${url.pathname}${q ? `?${q}` : ""}`;
}
