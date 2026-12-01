import type { Metadata } from "next";
import { postPath } from "./postPath";
import { CATEGORY_LABELS, type Category } from "./taxonomy";

/** Public address of the site. Set NEXT_PUBLIC_SITE_URL for the beta / final domain. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://hyfin-grove.vercel.app").replace(/\/+$/, "");

type Image = { url?: string | null; width?: number | null; height?: number | null; alt?: string | null };
type SeoPost = {
  title: string;
  slug: string;
  category: Category;
  excerpt?: string | null;
  heroImage?: Image | number | null;
  meta?: { title?: string | null; description?: string | null; image?: Image | number | null } | null;
  cds?: { imageUrl?: string | null } | null;
};

const MAX_DESCRIPTION = 160;
const clip = (s: string) => {
  if (s.length <= MAX_DESCRIPTION) return s;
  let end = MAX_DESCRIPTION - 1;
  // Never cut between the two halves of an emoji (a UTF-16 surrogate pair).
  if (/[\uD800-\uDBFF]/.test(s[end - 1])) end--;
  return `${s.slice(0, end).trimEnd()}…`;
};

export const seoTitle = (p: Pick<SeoPost, "title">) => `${p.title} · HYFIN`;
export const seoDescription = (p: Pick<SeoPost, "excerpt">) => clip((p.excerpt ?? "").trim());
export const absoluteUrl = (p: Pick<SeoPost, "category" | "slug">) => `${SITE_URL}${postPath(p)}`;

/** Where the admin's Preview button goes; null until the post has a slug and category. */
export const previewUrl = (p: Partial<Pick<SeoPost, "category" | "slug">>) =>
  p.slug && p.category ? absoluteUrl({ category: p.category, slug: p.slug }) : null;

const asImage = (i: Image | number | null | undefined): Image | null => (i && typeof i === "object" && i.url ? i : null);

/** Story page <head>: editor-written SEO fields win, otherwise title, summary and hero image. */
export function storyMetadata(p: SeoPost): Metadata {
  const url = absoluteUrl(p);
  const description = p.meta?.description || seoDescription(p) || undefined;
  const image = asImage(p.meta?.image) ?? asImage(p.heroImage) ?? asImage(p.cds?.imageUrl ? { url: p.cds.imageUrl } : null);
  return {
    // The layout's template adds " · HYFIN"; an editor's own SEO title is used exactly as written.
    title: p.meta?.title ? { absolute: p.meta.title } : p.title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      url,
      title: p.meta?.title || p.title,
      description,
      images: image ? [{ url: image.url!, width: image.width ?? undefined, height: image.height ?? undefined, alt: image.alt ?? undefined }] : [DEFAULT_SHARE_IMAGE],
    },
  };
}

/** The HYFIN card shown when a shared page has no picture of its own (public/og-default.png). */
export const DEFAULT_SHARE_IMAGE = { url: "/og-default.png", width: 1200, height: 630, alt: "HYFIN: Black music and culture from Milwaukee" };

/** A page's own picture for social shares, else the HYFIN card. */
export const shareImages = (url: string | null | undefined, alt: string) => (url ? [{ url, alt }] : [DEFAULT_SHARE_IMAGE]);

type ArticlePost = SeoPost & { byline?: string | null; publishedAt?: string | null; updatedAt?: string | null };
const HEADLINE_MAX = 110; // Google's limit for Article headlines

/** "Ana Rivera, Joey Grihalva" or "Ana Rivera and Joey Grihalva" → two people. */
const authorsOf = (byline: string | null | undefined, publisher: object) => {
  const names = (byline ?? "").split(/,|\band\b|&/).map((n) => n.trim()).filter(Boolean);
  return names.length ? names.map((name) => ({ "@type": "Person", name })) : [publisher];
};

/** A story as schema.org NewsArticle, so search engines know the headline, authors, dates and image. */
export function articleJsonLd(p: ArticlePost, siteUrl: string): string {
  const image = asImage(p.meta?.image) ?? asImage(p.heroImage) ?? asImage(p.cds?.imageUrl ? { url: p.cds.imageUrl } : null);
  const org = { "@type": "Organization", name: "HYFIN", url: siteUrl };
  const data = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: p.title.slice(0, HEADLINE_MAX),
    description: p.meta?.description || seoDescription(p) || undefined,
    image: image?.url ? [image.url] : undefined,
    datePublished: p.publishedAt ?? undefined,
    dateModified: p.updatedAt ?? p.publishedAt ?? undefined,
    articleSection: CATEGORY_LABELS[p.category],
    author: authorsOf(p.byline, org),
    publisher: { ...org, logo: { "@type": "ImageObject", url: `${siteUrl}/app/icon-512.png` } },
    mainEntityOfPage: `${siteUrl}${postPath(p)}`,
  };
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/** The search index lists every post's title: editors only until public search is built deliberately. */
export const searchIndexAccess = {
  read: ({ req }: { req: { user?: unknown } }) => Boolean(req.user),
};

/** Home › … › page as schema.org BreadcrumbList, so search results can show the path instead of a bare address. */
export function breadcrumbJsonLd(steps: Array<{ name: string; path: string }>, siteUrl: string): string {
  const all = [{ name: "HYFIN", path: "/" }, ...steps];
  const data = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: all.map((s, i) => ({ "@type": "ListItem", position: i + 1, name: s.name, item: `${siteUrl}${s.path}` })),
  };
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
