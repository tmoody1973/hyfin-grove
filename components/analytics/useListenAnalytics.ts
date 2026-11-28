"use client";

import { useEffect, useRef } from "react";
import type { Player } from "@/components/player/PlayerProvider";
import { trackEvent } from "@/lib/analytics/events";
import { listenStep, newListenClock } from "@/lib/analytics/listen";
import { isStandalone } from "@/lib/mobile/standalone";

const TICK_MS = 15_000;

/**
 * Listen Start / Listen 5 Min / Listen 30 Min for the live stream (decision 021). Rules in lib/analytics/listen.ts.
 * Lives beside the lock-screen hook in MiniPlayer, which already has the on-air show (no second live connection).
 */
export function useListenAnalytics(player: Pick<Player, "state">, show: string | null) {
  const clock = useRef(newListenClock());
  const latest = useRef({ show, from: "unknown" });
  const { source, status } = player.state;
  const live = source.kind === "live";
  const from = source.kind === "live" ? (source.from ?? "unknown") : "unknown";

  useEffect(() => {
    latest.current = { show, from };
  }, [show, from]);

  useEffect(() => {
    const step = (event: "playing" | "stopped" | "tick") => {
      const [next, signals] = listenStep(clock.current, event, Date.now());
      clock.current = next;
      for (const s of signals) {
        const props = { show: latest.current.show ?? "unknown", from: latest.current.from, app: isStandalone() };
        if (s.type === "start") trackEvent("Listen Start", props);
        else trackEvent(s.minutes === 5 ? "Listen 5 Min" : "Listen 30 Min", props);
      }
    };
    const playing = live && status === "playing";
    if (live && status === "loading") return; // buffering: neither playing nor stopped yet
    step(playing ? "playing" : "stopped");
    if (!playing) return;
    const t = setInterval(() => step("tick"), TICK_MS);
    const onVisible = () => step("tick"); // a phone waking up catches up at once
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [live, status]);
}
