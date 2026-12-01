import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { toCard } from "@/lib/stories";
import { Label } from "@/components/stories/StoryCard";
import { breadcrumbJsonLd } from "@/lib/seo";

const base = { id: 1, title: "T", slug: "t", category: "music", tags: [], show: null, byline: null, publishedAt: "2026-11-30", excerpt: null, heroImage: null, source: "cds", cds: { imageUrl: null } };

describe("card labels link to their show or tag (story links, 2026-12-01)", () => {
  it("a show's name links to the show page", () => {
    expect(toCard({ ...base, show: { id: 7, name: "Sounds Abound", slug: "sounds-abound" } } as never)).toMatchObject({ label: "Sounds Abound", labelHref: "/shows/sounds-abound" });
  });
  it("no show: the first tag links to its tag page", () => {
    expect(toCard({ ...base, tags: [{ id: 3, name: "Interviews", slug: "interviews" }] } as never)).toMatchObject({ label: "Interviews", labelHref: "/tag/interviews" });
  });
  it("no show or tag, or an NPR copy: no link", () => {
    expect(toCard(base as never)).toMatchObject({ label: null, labelHref: null });
    expect(toCard({ ...base, source: "npr", cds: { documentId: "g-1", imageUrl: null } } as never)).toMatchObject({ label: "NPR", labelHref: null });
  });
});

describe("Label: a chip, linked when it has somewhere to go", () => {
  it("a link with a comfortable tap height when given an address", () => {
    const html = renderToStaticMarkup(createElement(Label, { text: "Sounds Abound", href: "/shows/sounds-abound" }));
    expect(html).toMatch(/<a [^>]*href="\/shows\/sounds-abound"/);
    expect(html).toContain("min-h-6");
  });
  it("plain text otherwise", () => {
    expect(renderToStaticMarkup(createElement(Label, { text: "NPR" }))).toMatch(/^<span/);
  });
});

describe("breadcrumbJsonLd: Home › Music › Sounds Abound › story", () => {
  it("lists each step with its position and absolute address", () => {
    const d = JSON.parse(breadcrumbJsonLd([{ name: "Music", path: "/music" }, { name: "Sounds Abound", path: "/shows/sounds-abound" }, { name: "Sounds Abound: Afropop", path: "/music/sa" }], "https://hyfin.org"));
    expect(d["@type"]).toBe("BreadcrumbList");
    expect(d.itemListElement).toEqual([
      { "@type": "ListItem", position: 1, name: "HYFIN", item: "https://hyfin.org/" },
      { "@type": "ListItem", position: 2, name: "Music", item: "https://hyfin.org/music" },
      { "@type": "ListItem", position: 3, name: "Sounds Abound", item: "https://hyfin.org/shows/sounds-abound" },
      { "@type": "ListItem", position: 4, name: "Sounds Abound: Afropop", item: "https://hyfin.org/music/sa" },
    ]);
    expect(breadcrumbJsonLd([{ name: "</script>", path: "/x" }], "https://hyfin.org")).not.toContain("<");
  });
});
