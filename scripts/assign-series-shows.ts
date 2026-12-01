/**
 * Give synced CDS stories the show their series maps to (lib/cds/scope.ts), when they have none. The sync sets the
 * show only when it creates a story (after that the show is the editor's), so a series added to the map later
 * needs this once for stories that already arrived. Never changes a show an editor set, nor the category.
 *   pnpm tsx --env-file=.env.local scripts/assign-series-shows.ts --dry-run
 */
import config from "@payload-config";
import { getPayload } from "payload";
import { mapByCollections } from "@/lib/cds/scope";
import { nprDocsById } from "@/lib/npr/sync";

const dryRun = process.argv.includes("--dry-run");
const token = process.env.NPR_CDS_TOKEN;
if (!token) throw new Error("NPR_CDS_TOKEN is not set");

const lastSegment = (href: string) => href.split("/").filter(Boolean).pop() ?? href;

async function main() {
  const payload = await getPayload({ config });
  const { docs } = await payload.find({
    collection: "posts",
    where: { and: [{ "cds.documentId": { exists: true } }, { source: { not_equals: "npr" } }] },
    pagination: false,
    depth: 0,
    select: { title: true, show: true, cds: true },
  });
  const showless = docs.filter((d) => !d.show && d.cds?.documentId);
  const current = await nprDocsById(showless.map((d) => d.cds!.documentId!), token!);
  const showIds = new Map<string, number>();
  let assigned = 0;
  for (const post of showless) {
    const doc = current.get(post.cds!.documentId!);
    const mapped = doc ? mapByCollections((doc.collections ?? []).map((c) => lastSegment(c.href))) : null;
    if (!mapped) continue;
    if (!showIds.has(mapped.showSlug)) {
      const { docs: shows } = await payload.find({ collection: "shows", where: { slug: { equals: mapped.showSlug } }, limit: 1, depth: 0 });
      if (!shows[0]) {
        console.log(`  skip #${post.id}: no show "${mapped.showSlug}" in Payload`);
        continue;
      }
      showIds.set(mapped.showSlug, shows[0].id);
    }
    assigned++;
    console.log(`  #${post.id} → ${mapped.showName}: ${post.title.slice(0, 60)}`);
    if (!dryRun) await payload.update({ collection: "posts", id: post.id, data: { show: showIds.get(mapped.showSlug)! }, depth: 0 });
  }
  console.log(JSON.stringify({ cdsStories: docs.length, withoutShow: showless.length, assigned, dryRun }));
}

main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
