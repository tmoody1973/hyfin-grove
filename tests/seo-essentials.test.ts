import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CANONICAL_HOST, NOINDEX_OFF_DOMAIN } from "@/lib/seoHosts";
import { articleJsonLd, DEFAULT_SHARE_IMAGE, shareImages } from "@/lib/seo";
import { LeadStory } from "@/components/stories/LeadStory";

describe("noindex everywhere but hyfin.org (SEO essentials)", () => {
  // Next anchors `missing` host values as ^value$ (next/dist/shared/lib/router/utils/prepare-destination.js).
  const exempt = new RegExp(`^${CANONICAL_HOST}$`);
  it("hyfin.org and www.hyfin.org are the only addresses search engines may index", () => {
    expect(["hyfin.org", "www.hyfin.org"].every((h) => exempt.test(h))).toBe(true);
    expect(["beta.hyfin.org", "hyfin-grove.vercel.app", "hyfin.org.evil.example", "localhost"].some((h) => exempt.test(h))).toBe(false);
  });
  it("is one header rule on every path, sent unless the host is hyfin.org", () => {
    expect(NOINDEX_OFF_DOMAIN).toEqual({ source: "/:path*", missing: [{ type: "host", value: CANONICAL_HOST }], headers: [{ key: "X-Robots-Tag", value: "noindex" }] });
  });
});

describe("articleJsonLd: stories as NewsArticle", () => {
  const post = { title: "New Music Monday: Funk, punk and more", slug: "nmm", category: "music" as const, excerpt: "A sprawling double LP.", byline: "Ana Rivera, Joey Grihalva", publishedAt: "2026-11-30T12:00:00.000Z", updatedAt: "2026-11-30T15:00:00.000Z", heroImage: { url: "https://blob.example/nmm.jpg", width: 1600, height: 900 } };
  it("headline, dates, authors, image, section, publisher and the page it describes", () => {
    const d = JSON.parse(articleJsonLd(post, "https://hyfin.org"));
    expect(d).toMatchObject({
      "@context": "https://schema.org",
      "@type": "NewsArticle",
      headline: "New Music Monday: Funk, punk and more",
      description: "A sprawling double LP.",
      datePublished: "2026-11-30T12:00:00.000Z",
      dateModified: "2026-11-30T15:00:00.000Z",
      articleSection: "Music",
      image: ["https://blob.example/nmm.jpg"],
      author: [{ "@type": "Person", name: "Ana Rivera" }, { "@type": "Person", name: "Joey Grihalva" }],
      publisher: { "@type": "Organization", name: "HYFIN", url: "https://hyfin.org", logo: { "@type": "ImageObject", url: "https://hyfin.org/app/icon-512.png" } },
      mainEntityOfPage: "https://hyfin.org/music/nmm",
    });
  });
  it("no byline: HYFIN is the author; no image: none claimed; headline cut to 110; never a raw <", () => {
    const d = JSON.parse(articleJsonLd({ ...post, byline: null, heroImage: null, title: `<b>${"x".repeat(200)}` }, "https://hyfin.org"));
    expect(d.author).toEqual([{ "@type": "Organization", name: "HYFIN", url: "https://hyfin.org" }]);
    expect(d.image).toBeUndefined();
    expect(d.headline).toHaveLength(110);
    expect(articleJsonLd({ ...post, title: "</script><script>x" }, "https://hyfin.org")).not.toContain("<");
  });
  it("splits bylines on commas and 'and'", () => {
    expect(JSON.parse(articleJsonLd({ ...post, byline: "Ana Rivera and Joey Grihalva" }, "https://hyfin.org")).author).toHaveLength(2);
  });
});

describe("share images", () => {
  it("uses the page's own picture, else the HYFIN default card", () => {
    expect(shareImages("https://blob.example/art.jpg", "Ladies First")).toEqual([{ url: "https://blob.example/art.jpg", alt: "Ladies First" }]);
    expect(shareImages(null, "x")).toEqual([DEFAULT_SHARE_IMAGE]);
    expect(DEFAULT_SHARE_IMAGE).toMatchObject({ url: "/og-default.png", width: 1200, height: 630 });
  });
});

describe("LeadStory eager image (homepage LCP)", () => {
  const card = { id: 1, title: "T", href: "/music/t", excerpt: null, byline: null, publishedAt: null, imageUrl: "https://blob.example/a.jpg", imageAlt: "", label: null };
  it("the top lead loads its picture first", () => {
    const html = renderToStaticMarkup(createElement(LeadStory, { card, eager: true }));
    expect(html).toMatch(/loading="eager"/);
    expect(html).toMatch(/fetchPriority="high"|fetchpriority="high"/);
  });
  it("other leads stay lazy", () => {
    expect(renderToStaticMarkup(createElement(LeadStory, { card }))).toMatch(/loading="lazy"/);
  });
});
