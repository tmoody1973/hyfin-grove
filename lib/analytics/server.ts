import { track } from "@vercel/analytics/server";
import type { EventName, EventProps } from "./events";

/** A conversion recorded on the server (decision 021): ad blockers can't hide it. Never throws. */
export async function trackServer<N extends EventName>(name: N, props: EventProps[N], headers?: Headers): Promise<void> {
  try {
    await track(name, props, headers ? { headers } : undefined);
  } catch (err) {
    console.warn(`[analytics] couldn't record ${name}: ${err instanceof Error ? err.message : String(err)}`);
  }
}
