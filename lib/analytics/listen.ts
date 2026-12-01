/**
 * The listening clock behind Listen Start / Listen 5 Min / Listen 30 Min (decision 021). Pure: the player feeds it
 * "playing", "stopped" and periodic "tick"s with the time; it answers which events to send. Only time actually
 * playing counts. A pause of up to a minute continues the same listen (a lock-screen pause and resume, say);
 * longer, and the next play is a new listen. 5 minutes mirrors radio ratings' rule for counting a listener.
 */
export const LISTEN_MARKS = [5, 30] as const;
const RESUME_GRACE_MS = 60_000;

export type ListenSignal = { type: "start" } | { type: "milestone"; minutes: (typeof LISTEN_MARKS)[number] };
export type ListenClock = { active: boolean; playingSince: number | null; stoppedAt: number | null; playedMs: number; reportedMs: number; marked: readonly number[] };

export const newListenClock = (): ListenClock => ({ active: false, playingSince: null, stoppedAt: null, playedMs: 0, reportedMs: 0, marked: [] });

function marks(clock: ListenClock, playedMs: number): [ListenClock, ListenSignal[]] {
  const due = LISTEN_MARKS.filter((m) => playedMs >= m * 60_000 && !clock.marked.includes(m));
  return due.length ? [{ ...clock, marked: [...clock.marked, ...due] }, due.map((minutes) => ({ type: "milestone", minutes }))] : [clock, []];
}

export function listenStep(clock: ListenClock, event: "playing" | "stopped" | "tick", now: number): [ListenClock, ListenSignal[]] {
  if (event === "playing") {
    if (clock.playingSince !== null) return [clock, []];
    const continues = clock.active && clock.stoppedAt !== null && now - clock.stoppedAt <= RESUME_GRACE_MS;
    return continues
      ? [{ ...clock, playingSince: now, stoppedAt: null }, []]
      : [{ active: true, playingSince: now, stoppedAt: null, playedMs: 0, reportedMs: 0, marked: [] }, [{ type: "start" }]];
  }
  if (clock.playingSince === null) return [clock, []];
  const played = clock.playedMs + (now - clock.playingSince);
  if (event === "stopped") return marks({ ...clock, playingSince: null, stoppedAt: now, playedMs: played }, played);
  return marks(clock, played);
}

/**
 * Listen End (decision 022): the minutes played since the last report, to one decimal, including a stretch still
 * playing. Summed per show, it's listening time by show. The player reports on every stop, show change and page close,
 * so nothing is lost when a new listen resets the count.
 */
export function listenFlush(clock: ListenClock, now: number): [ListenClock, number] {
  const played = clock.playedMs + (clock.playingSince === null ? 0 : now - clock.playingSince);
  return [{ ...clock, reportedMs: played }, Math.round((played - clock.reportedMs) / 6_000) / 10];
}
