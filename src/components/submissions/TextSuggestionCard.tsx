import { useState } from "react";
import ConfirmSuggestionRemoval from "./ConfirmSuggestionRemoval";
import { Check, X, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { format } from "@/lib/userDates";
import { useUserTimezone } from "@/hooks/useUserTimezone";
import type { TextSuggestion } from "@/types/textSuggestion";
import SuggestionDescription from "./SuggestionDescription";
import TextSuggestionThread from "./TextSuggestionThread";

interface Props {
  submissionId: string; canReply: boolean; item: TextSuggestion; active: boolean; canResolve: boolean; busy: boolean; overlapCount?: number;
  onSelect: () => void; onDeselect: () => void; onDecide: (decision: "ACCEPTED" | "REJECTED" | "WITHDRAWN") => void;
}
export default function TextSuggestionCard({ submissionId, canReply, item, active, canResolve, busy, onSelect, onDeselect, onDecide, overlapCount = 0 }: Props) {
  useUserTimezone();
  const [confirmRemoval, setConfirmRemoval] = useState(false);
  const time = format(new Date(item.created_at), "MMM d, h:mm a zzz");
  const initials = item.author_name.split(" ").map(word => word[0]).slice(0, 2).join("");
  const pending = item.status === "PENDING";
  return <article onDoubleClick={event => { if (!(event.target as Element).closest("form, textarea, [aria-label=\"Remove suggestion\"]")) onDeselect(); }} data-suggestion-card={item.id} className={`rounded-xl border bg-blue-50/70 p-4 transition dark:bg-blue-950/20 ${active ? "border-blue-500 ring-2 ring-blue-100" : "border-transparent"}`}>
    <div className="flex items-start gap-2">
    <button type="button" onClick={onSelect} className="flex min-w-0 flex-1 items-center gap-2 text-left" aria-label={`Show suggestion by ${item.author_name}`}>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-blue-500 text-xs font-semibold text-white">{initials}</span>
      <span className="min-w-0"><span className="block truncate text-sm font-medium">{item.author_name}</span><span className="block text-[11px] text-muted-foreground">{time}</span></span>
    </button>
    {pending && item.can_withdraw && <Button type="button" size="icon" variant="ghost" className="size-8 shrink-0 text-muted-foreground hover:text-destructive" aria-label="Remove suggestion" title="Remove suggestion" disabled={busy} onClick={() => setConfirmRemoval(true)}><Trash2 className="size-3.5" /></Button>}
    </div>
    <button type="button" onClick={onSelect} className="mt-3 block w-full text-left"><SuggestionDescription item={item} /></button>
    {active && overlapCount > 0 && <p className="mt-2 text-xs text-blue-800 dark:text-blue-200">{overlapCount} other suggestion{overlapCount === 1 ? " affects" : "s affect"} this passage. All are shown in the text.</p>}
    {item.resolution_note && <p className="mt-2 text-xs text-muted-foreground">{item.resolution_note}</p>}
    {pending && !item.applicable && <p role="status" className="mt-2 text-xs text-amber-800">This passage was edited after the suggestion was made. Reject it to keep your current text, or ask for an updated suggestion.</p>}
    {pending && canResolve && <div className="mt-3 flex gap-2">
      <Button size="sm" variant="outline" className="gap-1 text-emerald-800" disabled={busy || !item.applicable} onClick={() => onDecide("ACCEPTED")}><Check className="size-4" />Accept</Button>
      <Button size="sm" variant="outline" className="gap-1" disabled={busy} onClick={() => onDecide("REJECTED")}><X className="size-4" />Reject</Button>
    </div>}
    {!pending && <p className="mt-3 text-xs font-medium text-muted-foreground">{item.status === "WITHDRAWN" ? "Removed by author" : item.status === "ACCEPTED" ? "Accepted by creator" : "Rejected by creator"}</p>}
    <ConfirmSuggestionRemoval open={confirmRemoval} onOpenChange={setConfirmRemoval} busy={busy} onConfirm={() => { setConfirmRemoval(false); onDeselect(); onDecide("WITHDRAWN"); }} />
    <TextSuggestionThread submissionId={submissionId} suggestionId={item.id} replies={item.replies ?? []} canReply={canReply} />
  </article>;
}
