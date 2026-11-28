"use client";

import { useEffect, useRef } from "react";
import { trackEvent, type EventProps } from "@/lib/analytics/events";

const MIN_ON_PAGE_MS = 10_000; // a short story visible on arrival isn't "read" until the reader has stayed a moment

/** Story Read (decision 021): sent once, when the end of the story comes into view after at least 10 seconds. */
export function ReadMarker(props: EventProps["Story Read"]) {
  const ref = useRef<HTMLDivElement>(null);
  const { section, source } = props;
  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window)) return;
    const arrived = Date.now();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting) || timer) return;
      io.disconnect();
      timer = setTimeout(() => trackEvent("Story Read", { section, source }), Math.max(0, arrived + MIN_ON_PAGE_MS - Date.now()));
    });
    io.observe(el);
    return () => {
      io.disconnect();
      clearTimeout(timer);
    };
  }, [section, source]);
  return <div ref={ref} aria-hidden="true" />;
}
