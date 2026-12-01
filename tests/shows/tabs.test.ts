import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { initialShowTab } from "@/lib/shows/tabs";
import { ShowTabs } from "@/components/shows/ShowTabs";

describe("initialShowTab: which tab a show page opens on", () => {
  it("stories when the show has them (Ladies First is mostly interviews)", () => {
    expect(initialShowTab({ tab: undefined, episode: undefined, hasStories: true, hasEpisode: true })).toBe("stories");
  });
  it("the episode when asked for, by ?tab=episode or a picked past episode", () => {
    expect(initialShowTab({ tab: "episode", episode: undefined, hasStories: true, hasEpisode: true })).toBe("episode");
    expect(initialShowTab({ tab: undefined, episode: "1764540000000", hasStories: true, hasEpisode: true })).toBe("episode");
  });
  it("whatever exists when only one does; never a tab with nothing in it", () => {
    expect(initialShowTab({ tab: undefined, episode: undefined, hasStories: false, hasEpisode: true })).toBe("episode");
    expect(initialShowTab({ tab: "episode", episode: undefined, hasStories: true, hasEpisode: false })).toBe("stories");
    expect(initialShowTab({ tab: "nonsense", episode: undefined, hasStories: true, hasEpisode: true })).toBe("stories");
  });
});

describe("ShowTabs: two tabs, both panels in the page", () => {
  const html = renderToStaticMarkup(
    createElement(ShowTabs, { initial: "stories", storiesLabel: "Stories · 25", episodeLabel: "Latest episode", stories: createElement("p", null, "STORY PANEL"), episode: createElement("p", null, "EPISODE PANEL") }),
  );
  it("is an accessible tab list with the counts in the labels", () => {
    expect(html).toContain('role="tablist"');
    expect(html).toMatch(/role="tab"[^>]*aria-selected="true"[^>]*>Stories · 25/);
    expect(html).toMatch(/role="tab"[^>]*aria-selected="false"[^>]*>Latest episode/);
  });
  it("each tab is a real address, so links and the back button work (and it works without JavaScript)", () => {
    expect(html).toContain('href="?tab=stories"');
    expect(html).toContain('href="?tab=episode"');
  });
  it("puts both panels in the page (search engines index the stories), hiding the inactive one", () => {
    expect(html).toContain("STORY PANEL");
    expect(html).toContain("EPISODE PANEL");
    expect(html).toMatch(/role="tabpanel"[^>]*hidden=""[^>]*>[\s\S]*EPISODE PANEL/);
    expect(html).not.toMatch(/role="tabpanel"[^>]*hidden=""[^>]*>[\s\S]*STORY PANEL[\s\S]*EPISODE PANEL/);
  });
});
