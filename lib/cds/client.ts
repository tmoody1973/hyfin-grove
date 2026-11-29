import { HYFIN_OWNER, isWordPressCopy, KNOWN_BIOGRAPHIES, SCOPE_COLLECTION_IDS } from "./scope";
import type { CdsDocument } from "./toPost";

const CDS_BASE = "https://content.api.npr.org/v1/documents";
const PAGE = 100;
const MAX_OFFSET = 2000; // CDS refuses offset + limit beyond this
const ID_BATCH = 50; // an ids query still pages: without limit, CDS returns only 20
const PREMIUM_PROFILE = "/v1/profiles/has-premium-audio";

type CdsGetOptions = {
  /** Let Next cache the answer this many seconds. Default: never cached (`cache: "no-store"`). */
  revalidate?: number;
  /** Default 10 s, so one stalled call cannot hold the 15-minute cron. */
  timeoutMs?: number;
  /** The thrown error's message when CDS answers with an error status. Default `CDS <status>`. */
  errorText?: (res: Response) => string;
};

/** One GET of CDS documents; throws on an error status. Every CDS read in the app goes through here. */
export async function cdsGet(params: URLSearchParams, token: string, fetchImpl: typeof fetch, opts: CdsGetOptions = {}): Promise<CdsDocument[]> {
  const { revalidate, timeoutMs = 10_000, errorText = (r: Response) => `CDS ${r.status}` } = opts;
  const res = await fetchImpl(`${CDS_BASE}?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
    ...(revalidate === undefined ? { cache: "no-store" as const } : { next: { revalidate } }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(errorText(res));
  return ((await res.json()) as { resources?: CdsDocument[] }).resources ?? [];
}

// The HYFIN sync has always named the status text too; kept word for word (no behavior change).
const SYNC = { errorText: (r: Response) => `CDS request failed: ${r.status} ${r.statusText}` };

/** Every Radio Milwaukee story in the HYFIN tag or a HYFIN series, minus premium items and WordPress copies. */
export async function fetchScopedDocuments(token: string, fetchImpl: typeof fetch = fetch): Promise<CdsDocument[]> {
  const docs: CdsDocument[] = [];
  for (let offset = 0; offset + PAGE <= MAX_OFFSET; offset += PAGE) {
    const params = new URLSearchParams({
      ownerHrefs: HYFIN_OWNER,
      collectionIds: SCOPE_COLLECTION_IDS.join(","), // comma list = any of these
      profileIds: "story",
      excludedProfileIds: "has-premium-audio",
      sort: "publishDateTime:desc",
      limit: String(PAGE),
      offset: String(offset),
    });
    const page = await cdsGet(params, token, fetchImpl, SYNC);
    docs.push(...page.filter((d) => !isWordPressCopy(d.id)));
    if (page.length < PAGE) break;
  }
  return docs;
}

/** Which of these ids CDS still returns as non-premium (anything else must come down). */
export async function fetchByIds(token: string, ids: string[], fetchImpl: typeof fetch = fetch): Promise<Set<string>> {
  const found = new Set<string>();
  for (let i = 0; i < ids.length; i += ID_BATCH) {
    const page = await cdsGet(new URLSearchParams({ ids: ids.slice(i, i + ID_BATCH).join(","), limit: String(ID_BATCH) }), token, fetchImpl, SYNC);
    for (const d of page) if (!d.profiles?.some((p) => p.href === PREMIUM_PROFILE)) found.add(d.id);
  }
  return found;
}

/** Biography document id → person's name, for bylines. */
export async function fetchBylineNames(token: string, ids: string[], fetchImpl: typeof fetch = fetch): Promise<Map<string, string>> {
  const unique = [...new Set(ids)];
  // CDS's answer wins; the known list only covers biographies CDS has stopped serving.
  const names = new Map(unique.filter((id) => Object.hasOwn(KNOWN_BIOGRAPHIES, id)).map((id) => [id, KNOWN_BIOGRAPHIES[id]]));
  for (let i = 0; i < unique.length; i += ID_BATCH) {
    const page = await cdsGet(new URLSearchParams({ ids: unique.slice(i, i + ID_BATCH).join(","), limit: String(ID_BATCH) }), token, fetchImpl, SYNC);
    for (const d of page) if (d.title) names.set(d.id, d.title);
  }
  return names;
}
