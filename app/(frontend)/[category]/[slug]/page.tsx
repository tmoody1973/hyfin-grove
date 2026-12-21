import type { Metadata } from "next";
import { ShareButton } from "@/components/pwa/ShareButton";
import { SignupBox } from "@/components/newsletter/SignupBox";
import Image from "next/image";
import Link from "next/link";
import config from "@payload-config";
import { getPayload } from "payload";
import { StoryCard } from "@/components/stories/StoryCard";
import { getPostPage } from "@/lib/stories";
import { permanentRedirect } from "next/navigation";
import { PlayButton } from "@/components/player/PlayButton";
import { ReadMarker } from "@/components/analytics/ReadMarker";
import { storySource } from "@/lib/analytics/events";
import { CdsBody } from "@/components/story/CdsBody";
import { RichBody } from "@/components/story/RichBody";
import type { BodyBlock } from "@/lib/cds/toPost";
import { getPostBySlug, postPath } from "@/lib/posts";
import { heroOpensBody } from "@/lib/heroFromBody";
import { legacyOr404 } from "@/lib/legacy/legacyOr404";
import { articleJsonLd, breadcrumbJsonLd, SITE_URL, storyMetadata } from "@/lib/seo";
import { routeSlug } from "@/lib/legacy";
import { CATEGORY_LABELS, isCategory } from "@/lib/taxonomy";
import type { Media, Show, Tag } from "@/payload-types";

// Cached at the edge for 5 minutes, so a crawler hitting stories costs one render per story per window, not one per
// request (2026-12-19: a bot made ~17 uncached renders a second). Saving a story refreshes its page at once
// (lib/revalidateStory.ts). The empty list is what lets Next cache paths it first meets at request time, and keeps the
// build from needing a database (Next docs: generateStaticParams, "all paths at runtime").
export const revalidate = 300;
export const generateStaticParams = () => [];

export async function generateMetadata({ params }: PageProps<"/[category]/[slug]">): Promise<Metadata> {
  const slug = routeSlug((await params).slug);
  const post = slug ? await getPostBySlug(slug) : null;
  return post ? storyMetadata(post as Parameters<typeof storyMetadata>[0]) : {};
}

const dateLine = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Chicago" });

/** Story page, from docs/mockups-html/screens/05-stories/article-with-audio-player.html (Figma wins). */
export default async function StoryPage({ params }: PageProps<"/[category]/[slug]">) {
  const { category, slug: rawSlug } = await params;
  const slug = routeSlug(rawSlug);
  if (!isCategory(category) || !slug) return legacyOr404(`/${category}/${rawSlug}`);
  const post = await getPostBySlug(slug);
  if (!post) return legacyOr404(`/${category}/${rawSlug}`);
  // NPR copies (plan 11) live at /npr/<id>, credited to npr.org; their section address only points there.
  if (post.source === "npr" && post.cds?.documentId) permanentRedirect(`/npr/${encodeURIComponent(post.cds.documentId)}`);
  if (post.category !== category) permanentRedirect(postPath(post));

  const uploaded = typeof post.heroImage === "object" ? (post.heroImage as Media | null) : null;
  // Synced CDS stories keep their photo on NPR's image server instead of an upload.
  const hero =
    uploaded ??
    (post.cds?.imageUrl
      ? { url: post.cds.imageUrl, alt: post.cds.imageAlt || post.title, width: 1440, height: 810, caption: post.cds.imageCaption ?? null, credit: post.cds.imageCredit ?? null }
      : null);
  const href = postPath(post);
  // Story links (2026-12-01): name the show and section as links, and end with more from the same show (else section).
  const show = post.show && typeof post.show === "object" ? (post.show as Show) : null;
  const tags = (post.tags ?? []).filter((t): t is Tag => typeof t === "object" && Boolean(t.slug));
  const section = CATEGORY_LABELS[post.category];
  const db = await getPayload({ config });
  const fromShow = show ? await getPostPage(db, { showId: show.id, excludeIds: [post.id], page: 1, perPage: 3 }) : null;
  // A show with no other stories yet (Sounds Abound has one) falls back to the section, so the story never ends empty.
  const moreFromShow = Boolean(show && fromShow?.cards.length);
  const more = moreFromShow ? fromShow! : await getPostPage(db, { category: post.category, excludeIds: [post.id], page: 1, perPage: 3 });
  const crumbs = [{ name: section, path: `/${post.category}` }, ...(show ? [{ name: show.name, path: `/shows/${show.slug}` }] : []), { name: post.title, path: href }];

  return (
    <article>
      {/* NewsArticle data for search engines (lib/seo.ts); NPR copies redirected above, so this is HYFIN's or Radio Milwaukee's. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: articleJsonLd(post as Parameters<typeof articleJsonLd>[0], SITE_URL) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: breadcrumbJsonLd(crumbs, SITE_URL) }} />
      <section className="px-[clamp(20px,4vw,60px)] pt-11">
        <div className="mx-auto flex max-w-[1320px] flex-col gap-[22px]">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
            <nav aria-label="Filed under" className="flex flex-wrap gap-2">
              <Link href={`/${post.category}`} className="inline-flex min-h-6 items-center bg-[#0070ff] px-2 py-[3px] font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-black hover:bg-white">
                {section}
              </Link>
              {show && (
                <Link href={`/shows/${show.slug}`} className="inline-flex min-h-6 items-center border border-white px-2 py-[3px] font-mono text-[11px] font-semibold uppercase tracking-[0.1em] hover:bg-white hover:text-black">
                  {show.name}
                </Link>
              )}
            </nav>
            <span className="font-mono text-xs text-ink-soft">
              {dateLine(post.publishedAt)}
              {post.byline ? ` · By ${post.byline}` : ""}
            </span>
            <ShareButton title={post.title} path={href} />
          </div>
          <h1 className="sg-fx max-w-[1100px] font-display text-[clamp(40px,6.2vw,92px)] leading-[0.95] tracking-[-0.02em] uppercase [text-wrap:balance]">
            {post.title}
          </h1>
          {post.excerpt && <p className="max-w-[760px] text-[clamp(19px,1.6vw,23px)] leading-[1.4] text-[#e6e6e6] [text-wrap:pretty]">{post.excerpt}</p>}
          {post.audio?.url && <div><PlayButton url={post.audio.url} title={post.title} href={href} /></div>}
        </div>
      </section>

      {hero?.url && !heroOpensBody(uploaded?.id, post.body) && (
        <figure className="mx-auto mt-10 max-w-[1320px] px-[clamp(20px,4vw,60px)]">
          <Image src={hero.url} alt={hero.alt ?? ""} width={hero.width ?? 1440} height={hero.height ?? 810} priority sizes="(min-width: 1440px) 1320px, 100vw" className="w-full border border-white" />
          {(hero.caption || hero.credit) && (
            <figcaption className="mt-2 font-mono text-xs text-ink-soft">{[hero.caption, hero.credit].filter(Boolean).join(" · ")}</figcaption>
          )}
        </figure>
      )}

      <section className="px-[clamp(20px,4vw,60px)] pt-10">
        <div className="mx-auto max-w-[1320px]">
          {post.source === "cds" || post.source === "station" ? (
            <CdsBody blocks={(post.cdsBody ?? []) as BodyBlock[]} className="story-body max-w-[720px] text-[19px] leading-[1.6]" />
          ) : (
            post.body && <RichBody data={post.body} href={href} className="story-body max-w-[720px] text-[19px] leading-[1.6]" />
          )}
          <ReadMarker section={post.category} source={storySource(post.source)} />
          {post.source === "station" && post.station?.url && (
            <p className="mt-12 max-w-[720px] border-t border-rule pt-6 font-mono text-xs text-ink-soft">
              From Uniquely Milwaukee.{" "}
              <a href={post.station.url} className="underline underline-offset-4" target="_blank" rel="noreferrer">
                Listen on Radio Milwaukee
              </a>
            </p>
          )}
          {post.source === "cds" && post.cds?.canonicalUrl && (
            <p className="mt-12 max-w-[720px] border-t border-rule pt-6 font-mono text-xs text-ink-soft">
              Originally published at{" "}
              <a href={post.cds.canonicalUrl} className="underline underline-offset-4" target="_blank" rel="noreferrer">
                radiomilwaukee.org
              </a>
            </p>
          )}
          {tags.length > 0 && (
            <nav aria-label="Tags" className="mt-10 flex max-w-[720px] flex-wrap gap-2">
              {tags.map((t) => (
                <Link key={t.id} href={`/tag/${t.slug}`} className="inline-flex min-h-11 items-center border border-white/50 px-3 font-mono text-xs uppercase tracking-[0.08em] hover:border-white hover:text-[#00ff9f]">
                  #{t.name}
                </Link>
              ))}
            </nav>
          )}
          {more.cards.length > 0 && (
            <section aria-labelledby="more-heading" className="mt-14 border-t border-white pt-6">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h2 id="more-heading" className="m-0 font-display text-2xl uppercase leading-none">More from {moreFromShow ? show!.name : section}</h2>
                <Link href={moreFromShow ? `/shows/${show!.slug}` : `/${post.category}`} className="font-mono text-xs uppercase tracking-[0.08em] underline underline-offset-4 hover:text-[#00ff9f]">
                  {moreFromShow ? `All ${show!.name} stories` : `All ${section} stories`}
                </Link>
              </div>
              <div className="mt-6 grid grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-6">
                {more.cards.map((c) => (
                  <StoryCard key={c.id} card={moreFromShow ? { ...c, label: null } : c} />
                ))}
              </div>
            </section>
          )}
          {/* Newsletter (plan 14): someone who just finished a story is the likeliest to sign up. */}
          <aside aria-label="Newsletter" className="mt-14 flex max-w-[720px] flex-col gap-3 border-t border-white pt-6">
            <p className="m-0 font-display text-2xl uppercase leading-none">Get stories like this in your inbox</p>
            <SignupBox placement="story" />
          </aside>
        </div>
      </section>
    </article>
  );
}
