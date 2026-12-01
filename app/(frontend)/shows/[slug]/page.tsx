import { legacyOr404 } from "@/lib/legacy/legacyOr404";
import config from "@payload-config";
import type { Metadata } from "next";
import Link from "next/link";

import { connection } from "next/server";
import { getPayload } from "payload";
import { cache } from "react";
import { ListenLiveButton } from "@/components/listen/ListenLiveButton";
import { PlayRow } from "@/components/listen/PlayRow";
import { ShowDescription } from "@/components/shows/ShowDescription";
import { ShowTabs } from "@/components/shows/ShowTabs";
import { LeadStory } from "@/components/stories/LeadStory";
import { StoryGrid } from "@/components/stories/StoryGrid";
import { normalizeName, weeklyLabel } from "@/lib/listen/attach";
import { toHostLite, toShowLite } from "@/lib/listen/directory";
import { episodesFor } from "@/lib/listen/episodes";
import { getAirings, getPlays } from "@/lib/listen/rmPlaylist";
import { formatDayKey, formatRange, todayKey } from "@/lib/listen/time";
import { initialShowTab } from "@/lib/shows/tabs";
import { getPostPage } from "@/lib/stories";
import { shareImages } from "@/lib/seo";
import type { Host } from "@/payload-types";

const DAY = 86_400_000;
const PAST_EPISODES = 4;
const STORIES_PER_PAGE = 12;
const SONGS_FIRST = 5; // the mockup's latest-episode preview; the rest behind "Show all"

const getShow = cache(async (slug: string) => {
  const { docs } = await (await getPayload({ config })).find({ collection: "shows", where: { slug: { equals: slug } }, limit: 1, depth: 2 }); // depth 2: hosts and their photos
  return docs[0] ?? null;
});

async function requestTime(): Promise<number> {
  await connection();
  return Date.now();
}

export async function generateMetadata({ params }: PageProps<"/shows/[slug]">): Promise<Metadata> {
  const show = await getShow((await params).slug);
  if (!show) return {};
  const artwork = show.artwork && typeof show.artwork === "object" ? show.artwork.url : null;
  return {
    title: show.name,
    description: show.description ?? undefined,
    alternates: { canonical: `/shows/${show.slug}` },
    openGraph: { siteName: "HYFIN", type: "website", url: `/shows/${show.slug}`, title: show.name, description: show.description ?? undefined, images: shareImages(artwork, show.name) },
  };
}

export default async function ShowPage({ params, searchParams }: PageProps<"/shows/[slug]">) {
  const { slug } = await params;
  const show = await getShow(slug);
  if (!show) return legacyOr404(`/shows/${slug}`);
  const now = await requestTime();
  const lite = toShowLite(show);
  const hosts = (show.hosts ?? []).filter((h): h is Host => typeof h === "object").map(toHostLite);
  const program = lite.cadenceProgramName;

  // Four weeks back for past episodes, one week ahead for the weekly label (35 days: rm-playlist's cap).
  const airings = program ? await getAirings(now - 28 * DAY, now + 7 * DAY) : null;
  const mine = airings?.ok ? airings.value.airings.filter((a) => normalizeName(a.name) === normalizeName(program!)) : [];
  const label = weeklyLabel(mine.filter((a) => a.startsAt > now - DAY));
  const episodes = program ? episodesFor(mine, program, now, PAST_EPISODES + 1) : [];
  const asked = Number((await searchParams).episode);
  const episode = episodes.find((e) => e.startsAt === asked) ?? episodes[0];
  const onNow = episodes[0] && episodes[0].endsAt > now ? episodes[0] : null;
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const storyPage = Math.max(1, Number.parseInt(one(sp.page) ?? "", 10) || 1);
  const [tracks, stories] = await Promise.all([
    episode ? getPlays({ afterMs: episode.startsAt, beforeMs: Math.min(episode.endsAt, now), limit: 200 }) : null,
    getPostPage(await getPayload({ config }), { showId: show.id, page: storyPage, perPage: STORIES_PER_PAGE }),
  ]);
  // Every card here is this show's: its name as each card's label would only repeat the page title.
  const cards = stories.cards.map((c) => ({ ...c, label: null }));
  const tab = initialShowTab({ tab: one(sp.tab), episode: one(sp.episode), hasStories: stories.total > 0, hasEpisode: Boolean(episode) });
  const songs = tracks?.ok ? [...tracks.value].sort((a, b) => a.playedAt - b.playedAt) : [];

  const storiesPanel = (
    <div className="flex flex-col gap-10">
      {storyPage === 1 && cards[0] && <LeadStory card={cards[0]} />}
      <StoryGrid cards={storyPage === 1 ? cards.slice(1) : cards} page={stories.page} totalPages={stories.totalPages} path={`/shows/${show.slug}`} />
    </div>
  );

  const episodePanel = episode && (
    <div>
      {episodes.length > 1 && (
        <nav aria-label="Episodes" className="-mx-[clamp(20px,4vw,60px)] flex gap-2 overflow-x-auto px-[clamp(20px,4vw,60px)] pb-1">
          {episodes.map((e) => (
            <Link
              key={e.startsAt}
              href={`/shows/${show.slug}?tab=episode&episode=${e.startsAt}`}
              aria-current={e === episode ? "page" : undefined}
              className={`inline-flex min-h-11 shrink-0 items-center border border-white px-3 font-mono text-xs ${e === episode ? "bg-white text-black" : "hover:text-[#00ff9f]"}`}
            >
              {formatDayKey(todayKey(e.startsAt))}
            </Link>
          ))}
        </nav>
      )}
      <p className="mt-4 font-mono text-xs uppercase tracking-[0.1em] text-ink-soft">
        {episode === episodes[0] ? "Latest episode" : "Episode"} · {formatRange(episode.startsAt, episode.endsAt)}
        {songs.length > 0 && ` · ${songs.length} songs`}
      </p>
      {airings && !airings.ok ? (
        <p className="py-6 text-ink-soft">Episode tracklists are unavailable right now. Try again in a minute.</p>
      ) : !tracks?.ok ? (
        <p className="py-6 text-ink-soft">The tracklist is unavailable right now.</p>
      ) : songs.length === 0 ? (
        <p className="py-6 text-ink-soft">No songs logged for this episode yet.</p>
      ) : (
        <>
          <ol className="mt-2">{songs.slice(0, SONGS_FIRST).map((p) => <PlayRow key={p.id} play={p} />)}</ol>
          {songs.length > SONGS_FIRST && (
            <details className="group">
              <summary className="inline-flex min-h-11 cursor-pointer list-none items-center font-mono text-xs uppercase tracking-[0.08em] underline underline-offset-4 group-open:hidden">
                Show all {songs.length} songs
              </summary>
              <ol>{songs.slice(SONGS_FIRST).map((p) => <PlayRow key={p.id} play={p} />)}</ol>
            </details>
          )}
        </>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-[1320px] px-[clamp(20px,4vw,60px)] pb-16 pt-10">
      <p className="font-mono text-xs text-ink-soft">/shows/{show.slug}</p>
      <h1 className="sg-fx sg-lines mt-3 break-words font-display text-[clamp(48px,8vw,104px)] uppercase leading-[0.85] tracking-[-0.02em]">{show.name}</h1>
      {label && <p className="mt-4 font-mono text-sm uppercase tracking-[0.08em]">{label}</p>}
      {hosts.length > 0 && (
        <ul className="mt-5 flex flex-wrap gap-x-8 gap-y-4">
          {hosts.map((h) => (
            <li key={h.slug}>
              <Link href={`/hosts/${h.slug}`} className="group flex items-center gap-3">
                {h.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- staff-uploaded host photo
                  <img src={h.photoUrl} alt="" width={52} height={52} loading="lazy" style={{ objectPosition: h.photoPosition }} className="size-[52px] border border-white/40 object-cover" />
                ) : (
                  <span aria-hidden="true" className="size-[52px] border border-white/40 bg-[#1a1a1a]" />
                )}
                <span>
                  <span className="block font-mono text-[10px] uppercase tracking-[0.12em] text-ink-soft">Hosted by</span>
                  <span className="block text-lg font-semibold group-hover:text-[#00ff9f]">{h.name}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {show.description && <ShowDescription text={show.description} />}
      {onNow && <div className="mt-6 flex items-center gap-4"><span className="font-mono text-xs uppercase tracking-[0.12em] text-[#ff0040]">On air now</span><ListenLiveButton /></div>}

      <div className="mt-10">
        {stories.total > 0 && episodePanel ? (
          <ShowTabs initial={tab} storiesLabel={`Stories · ${stories.total}`} episodeLabel="Latest episode" stories={storiesPanel} episode={episodePanel} />
        ) : stories.total > 0 ? (
          <section aria-labelledby="stories-heading">
            <h2 id="stories-heading" className="sg-lines mb-8 border-b border-white pb-2 font-display text-3xl uppercase">Stories</h2>
            {storiesPanel}
          </section>
        ) : episodePanel ? (
          <section aria-labelledby="episode-heading">
            <h2 id="episode-heading" className="border-b border-white pb-2 font-display text-3xl uppercase">Latest episode</h2>
            {episodePanel}
          </section>
        ) : (
          <p className="text-ink-soft">Stories and episodes from this show will appear here.</p>
        )}
      </div>
    </div>
  );
}
