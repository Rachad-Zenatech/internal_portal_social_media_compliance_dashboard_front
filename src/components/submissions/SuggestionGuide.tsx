/** Shared reading key for creator and reviewer suggestions. */
export default function SuggestionGuide() {
  return <p className="text-xs leading-relaxed text-muted-foreground">
    <span className="text-rose-900 line-through dark:text-rose-300">Crossed out</span>: suggested removal. {" "}
    <span className="text-emerald-800 underline dark:text-emerald-300">Green</span>: suggested addition. {" "}
    Select a comment to highlight its change. Overlapping suggestions stay visible together.
  </p>;
}
