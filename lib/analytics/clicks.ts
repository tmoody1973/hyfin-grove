import type { EventName, EventProps } from "./events";

/** Link clicks that are events (decision 021), worked out from the link alone, so server-rendered links need no code. */
export type ClickInput = { href: string; origin: string; page: string; from: string | null; ticket?: string | null };
type Click = { [N in EventName]: { name: N; props: EventProps[N] } }["Support Click" | "Song Link Click" | "Ticket Click"];

const SONG_SERVICES: Array<[string, EventProps["Song Link Click"]["service"]]> = [["open.spotify.com", "spotify"], ["music.apple.com", "apple-music"]];

/** "/" → home, "/listen/playlist" → playlist, "/music/some-story" → music. */
export function pageArea(path: string): string {
  const parts = path.split("/").filter(Boolean);
  return parts.length === 0 ? "home" : parts[0] === "listen" && parts[1] ? parts[1] : parts[0];
}

export function clickEvent(i: ClickInput): Click | null {
  let url: URL;
  try {
    url = new URL(i.href, i.origin);
  } catch {
    return null;
  }
  const from = i.from ?? pageArea(i.page);
  if (typeof i.ticket === "string") return { name: "Ticket Click", props: { event: i.ticket.slice(0, 100), from } };
  const song = SONG_SERVICES.find(([host]) => url.hostname === host);
  if (song) return { name: "Song Link Click", props: { service: song[1], from } };
  if (url.origin === i.origin && url.pathname === "/support" && i.page !== "/support") return { name: "Support Click", props: { from } };
  return null;
}
