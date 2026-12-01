import { suggestionDocumentClass } from "@/lib/suggestionDocumentStyles";
import { useEffect, useMemo, type ReactNode, type MouseEvent } from "react";
import { Pencil, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTextSuggestions } from "@/hooks/useTextSuggestions";
import { clearSuggestionFocus, focusSuggestion, setSuggestionDraft, useSuggestionNavigation } from "@/hooks/useSuggestionNavigation";
import { suggestionMarkup } from "@/lib/textSuggestionMarkup";
import SuggestingTextEditor from "@/components/compliance/screener/SuggestingTextEditor";
import ReviewRichTextEditor from "@/components/compliance/screener/ReviewRichTextEditor";
import SuggestionComments from "./SuggestionComments";

interface Props {
  submissionId: string; allowEdit?: boolean; creator?: boolean; commentsPlacement?: "panel" | "below";
  renderBody?: (body: ReactNode) => ReactNode;
  renderText?: (text: string, html: string, showFlags: boolean) => ReactNode;
}
export default function TextSuggestions(props: Props) {
  const navigation = useSuggestionNavigation(props.submissionId);
  const platform = navigation.draft ? navigation.draft.platform ?? "" : navigation.shown?.platform ?? "";
  return <TextSuggestionsForScope key={props.submissionId + "|" + platform} {...props} platform={platform} />;
}

function TextSuggestionsForScope({ submissionId, allowEdit, creator, renderText, renderBody, commentsPlacement = "below", platform }: Props & { platform: string }) {
  const navigation = useSuggestionNavigation(submissionId);
  const state = useTextSuggestions(submissionId, platform);
  const { query, draft, save } = state;
  const selected = navigation.focus?.id ?? null;
  const items = query.data?.suggestions.filter(item => (item.platform ?? "") === platform) ?? [];
  const markup = useMemo(() => suggestionMarkup(query.data?.html ?? "", items, selected, navigation.shown?.id), [query.data, platform, selected, navigation.shown?.id]);
  const hasChanges = !!draft && (draft.html !== draft.base.html || draft.text !== draft.base.text);
  useEffect(() => {
    setSuggestionDraft(submissionId, draft && !draft.direct ? { before: draft.base.text, after: draft.text, groups: draft.groups, formatting: hasChanges, platform: platform || null } : null);
    return () => setSuggestionDraft(submissionId, null);
  }, [submissionId, draft, hasChanges, platform]);
  useEffect(() => {
    if (!selected || draft) return;
    const frame = requestAnimationFrame(() => window.document.querySelector(`[data-suggestion-post="${submissionId}"] [data-suggestion-id="${selected}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" }));
    return () => cancelAnimationFrame(frame);
  }, [selected, markup, draft, submissionId]);
  if (query.isPending) return <p role="status" className="p-4 text-sm text-muted-foreground">Loading text suggestions...</p>;
  if (query.isError || !query.data) return <div role="alert" className="p-4 text-sm">Text suggestions could not load. <Button variant="outline" onClick={() => void query.refetch()}>Retry</Button></div>;
  const data = query.data;
  const pending = items.some(item => item.status === "PENDING" && item.applicable);
  const choose = (id: string) => navigation.focus?.id === id ? clearSuggestionFocus(submissionId) : focusSuggestion(submissionId, id, platform || null);
  const click = (event: MouseEvent) => {
    const selection = window.getSelection();
    if (selection && !selection.isCollapsed && selection.rangeCount && event.currentTarget instanceof HTMLElement
      && event.currentTarget.contains(selection.getRangeAt(0).commonAncestorContainer)) return;
    const id = (event.target as HTMLElement).closest("[data-suggestion-id]")?.getAttribute("data-suggestion-id");
    if (id) choose(id);
  };
  const text = pending ? <div aria-label="Text with suggestions" onClick={click} onKeyDown={event => {
    if (event.key === "Enter" || event.key === " ") { const id = (event.target as HTMLElement).getAttribute("data-suggestion-id"); if (id) { event.preventDefault(); choose(id); } }
  }} className={suggestionDocumentClass} dangerouslySetInnerHTML={{ __html: markup }} />
    : <div aria-label="Saved post text">{renderText?.(data.text, data.html, !platform) ?? <div className={suggestionDocumentClass} dangerouslySetInnerHTML={{ __html: data.html }} />}</div>;
  const displayText = renderBody ? renderBody(text) : text;
  const canSave = hasChanges && !!draft?.text.trim() && !save.isPending && !state.stale && !state.session.lost;
  return <section data-suggestion-post={submissionId} aria-label="Text suggestions" className="min-w-0 space-y-4 rounded-xl border bg-card p-4 sm:p-5">
    <header className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold">Text{platform ? " (" + platform.replaceAll("_", " ") + ")" : ""}</h3>
      {!draft && allowEdit && data.can_suggest && <Button size="sm" variant="outline" className="gap-2" disabled={state.session.starting || !!data.editing} onClick={() => void state.start(!!creator && !!data.can_edit_text)}><Pencil className="size-3.5" />Edit text</Button>}
      {!draft && creator && allowEdit && data.can_edit_text && <Button size="sm" variant="ghost" disabled={state.session.starting || !!data.editing} onClick={() => void state.start()}>Suggest changes</Button>}
    </header>
    {!draft && data.editing && <p role="status" className="rounded-lg bg-blue-50 p-3 text-sm text-blue-950"><strong>{data.editing.owner_name}</strong> is editing this text. You can read and reply to suggestions while you wait.</p>}
    {state.session.error && <p role="alert" className="text-sm text-amber-800">{state.session.error}</p>}
    {state.stale && <p role="alert" className="text-sm text-amber-800">The post text changed. Copy your unsaved edits, then cancel and reopen Edit text.</p>}
    {draft?.direct ? <ReviewRichTextEditor value={draft} onChange={state.update} disabled={save.isPending || state.session.lost} label="Edit post text" /> : draft ? <SuggestingTextEditor onSave={() => save.mutate()} saveDisabled={!canSave} saving={save.isPending} value={draft} saved={items} baseHtml={draft.base.html ?? ""} selected={selected} shown={navigation.shown?.id ?? null} onSelect={choose} onChange={state.update} disabled={save.isPending || state.session.lost} /> : displayText}
    {draft && <div className="flex gap-2"><Button size="sm" disabled={!canSave} onClick={() => save.mutate()}>{save.isPending ? "Saving..." : draft.direct ? "Save text" : "Save suggestions"}</Button><Button size="sm" variant="outline" disabled={save.isPending} onClick={state.cancel}>Cancel</Button></div>}
    {save.error && <p role="alert" className="text-sm text-destructive">{save.error.message}</p>}
    {commentsPlacement === "below" ? <div aria-label="Comments" className="space-y-3 border-t pt-4"><h3 className="flex items-center gap-2 text-sm font-semibold"><MessageSquare className="size-4" />Comments</h3><SuggestionComments submissionId={submissionId} creator={creator} /></div>
      : <p className="text-xs text-muted-foreground">Suggested edits and replies are in Comments. Select a comment to highlight its passage.</p>}
  </section>;
}
