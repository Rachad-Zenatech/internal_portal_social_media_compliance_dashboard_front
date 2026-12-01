import type { TextSuggestion } from "@/types/textSuggestion";

/** Keep every proposal visible, including alternatives for the same passage. */
export function visibleSuggestions(items: TextSuggestion[], _selected: string | null) {
  return items.filter(item => item.status === "PENDING" && item.applicable)
    .toSorted((a, b) => a.start - b.start || a.end - b.end || a.created_at.localeCompare(b.created_at));
}

/** Insertions at the same anchor are alternatives; adjacent replacements are independent. */
export function suggestionsOverlap(left: TextSuggestion, right: TextSuggestion) {
  if (left.start === left.end && right.start === right.end) return left.start === right.start;
  if (left.start === left.end) return right.start < left.start && left.start < right.end;
  if (right.start === right.end) return left.start < right.start && right.start < left.end;
  return left.start < right.end && right.start < left.end;
}
