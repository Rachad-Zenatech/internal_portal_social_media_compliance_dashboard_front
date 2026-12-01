import { Undo2, Redo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSuggestionHistory } from "@/hooks/useSuggestionHistory";
import type { TextSuggestionState } from "@/types/textSuggestion";

export default function CreatorSuggestionHistory({ submissionId, data, disabled }: { submissionId: string; data: TextSuggestionState; disabled: boolean }) {
  const change = useSuggestionHistory(submissionId, data.history_revision);
  const busy = disabled || change.isPending || !!data.editing || !data.history_revision;
  return <div className="flex flex-wrap items-center gap-1">
    <Button type="button" size="sm" variant="ghost" className="gap-1.5" title="Undo your last suggestion decision" aria-label="Undo last suggestion decision" disabled={busy || !data.can_undo} onClick={() => change.mutate("UNDO")}><Undo2 className="size-3.5" />Undo</Button>
    <Button type="button" size="sm" variant="ghost" className="gap-1.5" title="Redo your last undone suggestion decision" aria-label="Redo suggestion decision" disabled={busy || !data.can_redo} onClick={() => change.mutate("REDO")}><Redo2 className="size-3.5" />Redo</Button>
    {change.error && <p role="alert" className="w-full text-xs text-destructive">{change.error.message}</p>}
  </div>;
}
