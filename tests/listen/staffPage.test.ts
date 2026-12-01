import { describe, expect, it } from "vitest";
import { profileFromHtml, profileLinks } from "@/lib/listen/staffPage";

describe("radiomilwaukee.org staff pages", () => {
  it("maps names to profile pages", () => {
    const html = '<a aria-label="Paula Lovo" href="https://radiomilwaukee.org/people/paula-lovo"></a><a aria-label="Kenny Perez" href="https://radiomilwaukee.org/people/kenny-perez">';
    expect(profileLinks(html).get("paula lovo")).toBe("https://radiomilwaukee.org/people/paula-lovo");
    expect(profileLinks(html).size).toBe(2);
  });
  it("reads the photo and the biography as plain text", () => {
    const html = `<meta property="og:image" content="https://npr.brightspotcdn.com/x.jpg?a=1&amp;b=2">
      <div class="AuthorPage-fullBiography-content RTB"><p><b>Hometown:</b> Milwaukee.</p><p><b>First concert:</b> &quot;Best of Both Worlds&quot;</p></div>`;
    expect(profileFromHtml(html)).toEqual({ photoUrl: "https://npr.brightspotcdn.com/x.jpg?a=1&b=2", bio: 'Hometown: Milwaukee.\nFirst concert: "Best of Both Worlds"' });
  });
  it("uses the original photo, not Brightspot's 1200 × 630 share crop (it cut off faces)", () => {
    const og = "https://npr.brightspotcdn.com/dims4/default/bb60384/2147483647/strip/true/crop/2400x1260+0+870/resize/1200x630!/quality/90/?url=https%3A%2F%2Fnpr-brightspot.s3.amazonaws.com%2F70%2F6d%2F03677043439da35d29ecafb30bf8%2Fbritt-gottschalk-02.jpg";
    expect(profileFromHtml(`<meta property="og:image" content="${og}">`).photoUrl).toBe(
      "https://npr-brightspot.s3.amazonaws.com/70/6d/03677043439da35d29ecafb30bf8/britt-gottschalk-02.jpg",
    );
  });
  it("returns nulls when a page has neither", () => expect(profileFromHtml("<html></html>")).toEqual({ photoUrl: null, bio: null }));
});
