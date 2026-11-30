import SuggestionDescription from "./SuggestionDescription";
import type { SuggestionGroup } from "@/types/textSuggestion";
import { diffWords } from "@/lib/wordDiff";
export default function DraftTextSuggestions({ before, after, formatting, groups = [] }: { before: string; after: string; formatting: boolean; groups?: SuggestionGroup[] }) {
  const changes = groups.length ? groups.map(item => ({ removed: item.before_text, added: item.after_text })) : diffWords(before, after).filter(part => part.kind === "change");
  const cards = changes.map((part, index) => <div key={index} className="rounded-xl border bg-blue-50/40 p-4 text-sm">
    <p className="text-xs font-semibold">Your suggestion {index + 1}</p>
    <div className="mt-2"><SuggestionDescription item={{ before_text: part.removed, after_text: part.added, formatting: false }} /></div>
  </div>);
  return <div className="space-y-3"><p className="text-xs font-medium text-muted-foreground">Unsaved suggestions - click Save suggestion to add them to Comments</p>{cards}
    {!changes.length && <p className="rounded-lg border p-3 text-xs text-muted-foreground">{formatting ? "Formatting change. It will be saved as one suggestion so the creator can accept or reject it safely." : "Type your changes in the document. The original stays unchanged until accepted."}</p>}
  </div>;
}
