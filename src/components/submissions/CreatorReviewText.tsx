import SuggestionGuide from "./SuggestionGuide";
import { useEffect, useMemo, type MouseEvent } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import ReviewRichTextEditor from "@/components/compliance/screener/ReviewRichTextEditor";
import { useCreatorReviewText } from "@/hooks/useCreatorReviewText";
import { clearSuggestionFocus, focusSuggestion, useSuggestionNavigation } from "@/hooks/useSuggestionNavigation";
import { suggestionMarkup } from "@/lib/textSuggestionMarkup";
import { suggestionDocumentClass } from "@/lib/suggestionDocumentStyles";
import { captionTextId } from "@/lib/captionNote";

export default function CreatorReviewText({ submissionId }: { submissionId: string }) {
  const state = useCreatorReviewText(submissionId);
  const navigation = useSuggestionNavigation(submissionId);
  const data = state.query.data;
  const markup = useMemo(() => suggestionMarkup(data?.html ?? "", data?.suggestions ?? [], navigation.focus?.id ?? null, navigation.shown?.id), [data, navigation.focus, navigation.shown]);
  useEffect(() => {
    const id = navigation.focus?.id;
    if (id) document.querySelector(`[data-suggestion-post="${submissionId}"] [data-suggestion-id="${id}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [submissionId, navigation.focus, markup]);
  if (state.query.isPending) return <p role="status">Loading post text...</p>;
  if (state.query.isError || !data) return <p role="alert">Post text could not load. <Button variant="outline" onClick={() => void state.query.refetch()}>Retry</Button></p>;
  const pick = (event: MouseEvent) => {
    const id = (event.target as HTMLElement).closest("[data-suggestion-id]")?.getAttribute("data-suggestion-id");
    if (id) navigation.focus?.id === id ? clearSuggestionFocus(submissionId) : focusSuggestion(submissionId, id, null);
  };
  const editing = !!state.draft;
  const busy = state.save.isPending;
  return <section data-suggestion-post={submissionId} aria-label="Your post text" className="min-w-0 space-y-3 rounded-xl border bg-card p-4">
    <header className="flex items-center justify-between gap-2"><h2 className="font-semibold">Text</h2>
      {!editing && data.can_edit_text && <Button size="sm" variant="outline" disabled={state.session.starting || !!data.editing} onClick={state.start}><Pencil className="mr-1.5 size-3.5" />Edit text</Button>}
    </header>
    {!editing && data.editing && <p role="status" className="rounded-lg bg-blue-50 p-3 text-sm text-blue-950">{data.editing.owner_name} is editing this text. You can still read and reply.</p>}
    {editing ? <ReviewRichTextEditor value={state.draft!} onChange={state.update} disabled={busy || state.session.lost || !data.can_edit_text} />
      : <div id={captionTextId(submissionId)} className={suggestionDocumentClass} onClick={pick} dangerouslySetInnerHTML={{ __html: markup }} />}
    {editing && <div className="flex gap-2"><Button size="sm" disabled={!state.canSave} onClick={() => state.save.mutate()}>{busy ? "Saving..." : "Save text"}</Button><Button size="sm" variant="outline" disabled={busy} onClick={state.cancel}>Cancel</Button></div>}
    {state.stale && <p role="alert" className="text-sm text-amber-800">The text changed while you were editing. Copy your draft, then cancel and reopen the latest text.</p>}
    {state.session.error && <p role="alert" className="text-sm text-amber-800">{state.session.error}</p>}
    {state.save.error && <p role="alert" className="text-sm text-destructive">{state.save.error.message}</p>}
    <SuggestionGuide />
    <p className="text-xs text-muted-foreground">Accept or reject suggested edits in Comments. Saving your own edits updates the post text for reviewers; photos stay locked.</p>
  </section>;
}
