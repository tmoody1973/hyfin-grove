"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { Player } from "@/components/player/PlayerProvider";
import { trackEvent } from "@/lib/analytics/events";
import { listenFlush, listenStep, newListenClock, type ListenClock } from "@/lib/analytics/listen";
import { isStandalone } from "@/lib/mobile/standalone";

const TICK_MS = 15_000;

type Latest = { show: string | null; from: string };
const listenProps = (l: Latest) => ({ show: l.show ?? "unknown", from: l.from, app: isStandalone() });

/** Listen End (decision 022): the minutes played since the last report, credited to the show that was on. */
function reportMinutes(clock: RefObject<ListenClock>, latest: Latest) {
  const [next, minutes] = listenFlush(clock.current, Date.now());
  clock.current = next;
  if (minutes > 0) trackEvent("Listen End", { ...listenProps(latest), minutes });
}

/**
 * Listen Start / Listen 5 Min / Listen 30 Min for the live stream (decision 021), and Listen End with the minutes
 * played (decision 022): on each stop, show change and page close. Rules in lib/analytics/listen.ts.
 * Lives beside the lock-screen hook in MiniPlayer, which already has the on-air show (no second live connection).
 */
export function useListenAnalytics(player: Pick<Player, "state">, show: string | null) {
  const clock = useRef(newListenClock());
  const latest = useRef<Latest>({ show, from: "unknown" });
  const { source, status } = player.state;
  const live = source.kind === "live";
  const from = source.kind === "live" ? (source.from ?? "unknown") : "unknown";

  useEffect(() => {
    if (latest.current.show !== show) reportMinutes(clock, latest.current); // minutes so far belong to the show that was on
    latest.current = { show, from };
  }, [show, from]);

  useEffect(() => {
    const step = (event: "playing" | "stopped" | "tick") => {
      const [next, signals] = listenStep(clock.current, event, Date.now());
      clock.current = next;
      for (const s of signals) {
        const props = listenProps(latest.current);
        if (s.type === "start") trackEvent("Listen Start", props);
        else trackEvent(s.minutes === 5 ? "Listen 5 Min" : "Listen 30 Min", props);
      }
      if (event === "stopped") reportMinutes(clock, latest.current);
    };
    const playing = live && status === "playing";
    if (live && status === "loading") return; // buffering: neither playing nor stopped yet
    step(playing ? "playing" : "stopped");
    if (!playing) return;
    const t = setInterval(() => step("tick"), TICK_MS);
    const onVisible = () => step("tick"); // a phone waking up catches up at once
    const onLeave = () => reportMinutes(clock, latest.current); // tab closed mid-listen: GA's beacon still sends
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pagehide", onLeave);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pagehide", onLeave);
    };
  }, [live, status]);
}
