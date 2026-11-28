/** Campaign tags (utm_source, utm_campaign) from the address a visitor landed on, kept for the visit (decision 021). */
export type Utm = { utm_source?: string; utm_campaign?: string };
const KEY = "hyfin:utm";
const tidy = (v: string | null) => (v && v.trim() ? v.trim().toLowerCase().slice(0, 100) : undefined);

export function utmFromSearch(search: string): Utm | null {
  const p = new URLSearchParams(search);
  const utm: Utm = {};
  const source = tidy(p.get("utm_source"));
  const campaign = tidy(p.get("utm_campaign"));
  if (source) utm.utm_source = source;
  if (campaign) utm.utm_campaign = campaign;
  return source || campaign ? utm : null;
}

/** On landing: remember this visit's campaign tags, if the address has any. */
export function rememberUtm(search: string): void {
  const utm = utmFromSearch(search);
  try {
    if (utm) sessionStorage.setItem(KEY, JSON.stringify(utm));
  } catch {
    /* storage off: no attribution */
  }
}

/** This visit's campaign tags, for conversion events. */
export function currentUtm(): Utm {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (utmFromSearch(new URLSearchParams(JSON.parse(raw) as Record<string, string>).toString()) ?? {}) : {};
  } catch {
    return {};
  }
}
