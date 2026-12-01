/** The two halves of a show page (show-page tabs, 2026-12-01): readers want stories, listeners want songs. */
export type ShowTab = "stories" | "episode";

/**
 * Which tab opens: the episode when asked for (?tab=episode, or a past episode picked with ?episode=), else stories
 * when the show has any, else the episode. Never a tab with nothing in it.
 */
export function initialShowTab(o: { tab: string | undefined; episode: string | undefined; hasStories: boolean; hasEpisode: boolean }): ShowTab {
  if (!o.hasStories) return "episode";
  if (!o.hasEpisode) return "stories";
  return o.tab === "episode" || o.episode ? "episode" : "stories";
}
