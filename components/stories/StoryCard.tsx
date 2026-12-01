import Image from "next/image";
import Link from "next/link";
import type { Card } from "@/lib/stories";

const date = new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", year: "numeric" });

/** "Paula Lovo · Nov 19, 2026", either half alone, or null when there is neither. */
export function metaLine(card: Pick<Card, "byline" | "publishedAt">): string | null {
  const parts = [card.byline, card.publishedAt ? date.format(new Date(card.publishedAt)) : null].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}

/** The card's picture box: the image, or a placeholder of exactly the same size. */
/** `eager`: the page's main picture (its Largest Contentful Paint), fetched first instead of lazily. */
export function MediaBox({ card, box, sizes, eager = false }: { card: Card; box: string; sizes: string; eager?: boolean }) {
  return (
    <span data-media-box={box} className={`sg-frame relative block w-full overflow-hidden border border-white bg-paper-deep ${box}`}>
      {card.imageUrl ? (
        <Image src={card.imageUrl} alt={card.imageAlt} fill sizes={sizes} className="object-cover" {...(eager ? { loading: "eager" as const, fetchPriority: "high" as const } : {})} />
      ) : (
        <span aria-hidden className="absolute bottom-3 left-3 font-display text-lg uppercase text-white/25">
          HYFIN
        </span>
      )}
    </span>
  );
}

const CHIP = "self-start bg-[#0070ff] px-2 py-[3px] font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-black";

/** The blue chip over a story: a link to its show or tag when it has one (24px tall at least, to tap on phones). */
export function Label({ text, href }: { text: string; href?: string | null }) {
  return href ? (
    <Link href={href} className={`${CHIP} inline-flex min-h-6 items-center hover:bg-white`}>
      {text}
    </Link>
  ) : (
    <span className={CHIP}>{text}</span>
  );
}

const BOX = { sm: "h-[120px]", md: "h-[190px]" } as const;
const TITLE = { sm: "text-lg", md: "text-[21px]" } as const;

/** A story in a grid (mockup music-page "Latest in music"): picture, label, headline, byline · date. */
export function StoryCard({ card, size = "md" }: { card: Card; size?: "sm" | "md" }) {
  const meta = metaLine(card);
  return (
    <article className="flex min-w-0 flex-col gap-2.5">
      <Link href={card.href} transitionTypes={["nav-forward"]} tabIndex={-1} aria-hidden>
        <MediaBox card={card} box={BOX[size]} sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw" />
      </Link>
      {card.label && <Label text={card.label} href={card.labelHref} />}
      <h3 className={`m-0 break-words font-semibold leading-tight ${TITLE[size]}`}>
        <Link href={card.href} transitionTypes={["nav-forward"]} className="sg-hov inline-block hover:text-[#00ff9f]">
          {card.title}
        </Link>
      </h3>
      {meta && (
        <span data-meta className="font-mono text-xs text-ink-soft">
          {meta}
        </span>
      )}
    </article>
  );
}
