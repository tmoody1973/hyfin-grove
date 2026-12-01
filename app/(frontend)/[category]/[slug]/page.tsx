import type { Metadata } from "next";
import { ShareButton } from "@/components/pwa/ShareButton";
import { SignupBox } from "@/components/newsletter/SignupBox";
import Image from "next/image";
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
import { articleJsonLd, SITE_URL, storyMetadata } from "@/lib/seo";
import { routeSlug } from "@/lib/legacy";
import { CATEGORY_LABELS, isCategory } from "@/lib/taxonomy";
import type { Media } from "@/payload-types";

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

  return (
    <article>
      {/* NewsArticle data for search engines (lib/seo.ts); NPR copies redirected above, so this is HYFIN's or Radio Milwaukee's. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: articleJsonLd(post as Parameters<typeof articleJsonLd>[0], SITE_URL) }} />
      <section className="px-[clamp(20px,4vw,60px)] pt-11">
        <div className="mx-auto flex max-w-[1320px] flex-col gap-[22px]">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
            <span className="bg-[#0070ff] px-2 py-[3px] font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-black">
              {CATEGORY_LABELS[post.category]}
            </span>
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
