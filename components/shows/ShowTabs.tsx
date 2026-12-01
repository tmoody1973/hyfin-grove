"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { ShowTab } from "@/lib/shows/tabs";

const ORDER: ShowTab[] = ["stories", "episode"];
// Just below whatever already sticks: the phone top bar (55px + its notch padding) or the desktop on-air bar (77px).
const STICK = "sticky top-[calc(55px+max(10px,env(safe-area-inset-top)))] lg:top-[77px]";

/**
 * Stories | Latest episode (show-page tabs). Both panels are in the page, so search engines index the stories and
 * switching is instant; each tab is also a real address (?tab=…), so links, the back button and no-JavaScript work.
 * Keyboard: arrow keys, Home and End move between tabs (ARIA tabs pattern).
 */
export function ShowTabs({ initial, storiesLabel, episodeLabel, stories, episode }: { initial: ShowTab; storiesLabel: string; episodeLabel: string; stories: ReactNode; episode: ReactNode }) {
  const [tab, setTab] = useState<ShowTab>(initial);
  const refs = useRef<Partial<Record<ShowTab, HTMLAnchorElement | null>>>({});
  const label: Record<ShowTab, string> = { stories: storiesLabel, episode: episodeLabel };

  const choose = (t: ShowTab, focus = false) => {
    setTab(t);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", t);
    window.history.replaceState(window.history.state, "", url);
    if (focus) refs.current[t]?.focus();
  };
  const onKey = (e: KeyboardEvent<HTMLAnchorElement>) => {
    const i = ORDER.indexOf(tab);
    const next = { ArrowRight: ORDER[(i + 1) % ORDER.length], ArrowLeft: ORDER[(i - 1 + ORDER.length) % ORDER.length], Home: ORDER[0], End: ORDER[ORDER.length - 1] }[e.key];
    if (!next) return;
    e.preventDefault();
    choose(next, true);
  };

  return (
    <div>
      <div role="tablist" aria-label="Show sections" className={`${STICK} z-20 -mx-[clamp(20px,4vw,60px)] flex border-b border-white bg-black px-[clamp(20px,4vw,60px)]`}>
        {ORDER.map((t) => (
          <a
            key={t}
            ref={(el) => {
              refs.current[t] = el;
            }}
            id={`tab-${t}`}
            role="tab"
            aria-selected={tab === t}
            aria-controls={`panel-${t}`}
            tabIndex={tab === t ? 0 : -1}
            href={`?tab=${t}`}
            onClick={(e) => {
              e.preventDefault();
              choose(t);
            }}
            onKeyDown={onKey}
            className={`flex min-h-12 flex-1 items-center justify-center border-b-[3px] px-2 font-mono text-xs font-semibold uppercase tracking-[0.08em] lg:flex-none lg:px-6 ${tab === t ? "border-[#00ff9f] text-white" : "border-transparent text-ink-soft hover:text-white"}`}
          >
            {label[t]}
          </a>
        ))}
      </div>
      <div role="tabpanel" id="panel-stories" aria-labelledby="tab-stories" hidden={tab !== "stories"} className="pt-8">
        {stories}
      </div>
      <div role="tabpanel" id="panel-episode" aria-labelledby="tab-episode" hidden={tab !== "episode"} className="pt-6">
        {episode}
      </div>
    </div>
  );
}
