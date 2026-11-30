import type { TextSuggestion } from "@/types/textSuggestion";
interface Cluster { start: number; end: number; items: TextSuggestion[]; }
function overlaps(cluster: Cluster, item: TextSuggestion) {
  if (cluster.start === cluster.end && item.start === item.end) return cluster.start === item.start;
  if (item.start === item.end) return cluster.start < item.start && item.start < cluster.end;
  return item.start < cluster.end;
}
/** One visible proposal for a passage; comments let readers choose its alternatives. */
export function visibleSuggestions(items: TextSuggestion[], selected: string | null) {
  const clusters: Cluster[] = [];
  for (const item of items.filter(item => item.status === "PENDING" && item.applicable)
    .toSorted((a, b) => a.start - b.start || a.end - b.end)) {
    const cluster = clusters.at(-1);
    if (cluster && overlaps(cluster, item)) {
      cluster.end = Math.max(cluster.end, item.end);
      cluster.items.push(item);
    } else clusters.push({ start: item.start, end: item.end, items: [item] });
  }
  return clusters.map(cluster => cluster.items.find(item => item.id === selected) ?? cluster.items[0]);
}
