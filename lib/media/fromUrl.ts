/**
 * Copy a remote image into Media once, keyed by its original URL (`sourceUrl`). Shared by the WordPress import
 * (`ensureMedia`) and the host-photo seed (`scripts/seed-listen.ts`); each passes its own timeout, file name,
 * fallback mimetype and error label, and handles failures its own way.
 */
import type { Payload } from "payload";

/** The Media doc already copied from `url`, or null. This lookup is what stops duplicate Media rows. */
export async function findMediaBySourceUrl(payload: Payload, url: string): Promise<number | null> {
  const { docs } = await payload.find({ collection: "media", where: { sourceUrl: { equals: url } }, limit: 1, depth: 0 });
  return docs[0] ? docs[0].id : null;
}

export type UploadFromUrlOptions = {
  alt: string;
  timeoutMs: number;
  /** File name for the upload, from the source URL. */
  name: (url: string) => string;
  /** Used when the response has no content-type. */
  fallbackMimetype: string;
  /** Goes before "HTTP <status>" in the error thrown on a non-OK response. */
  httpErrorPrefix?: string;
};

/** Download `url` and upload it as a new Media doc. Throws on a non-OK response, a fetch error or a failed upload. */
export async function uploadMediaFromUrl(payload: Payload, url: string, opts: UploadFromUrlOptions): Promise<number> {
  const res = await fetch(url, { signal: AbortSignal.timeout(opts.timeoutMs) });
  if (!res.ok) throw new Error(`${opts.httpErrorPrefix ?? ""}HTTP ${res.status}`);
  const data = Buffer.from(await res.arrayBuffer());
  const doc = await payload.create({
    collection: "media",
    data: { alt: opts.alt, sourceUrl: url },
    file: { data, mimetype: res.headers.get("content-type") ?? opts.fallbackMimetype, name: opts.name(url), size: data.length },
  });
  return doc.id;
}
