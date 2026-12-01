import type { ReactNode } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { useTextSuggestions } from "@/hooks/useTextSuggestions";
import { clearSuggestionFocus, focusSuggestion, useDismissSuggestionHighlight, useSuggestionNavigation } from "@/hooks/useSuggestionNavigation";
import { suggestionsOverlap } from "@/lib/suggestionAlternatives";
import TextSuggestionCard from "./TextSuggestionCard";
import CreatorSuggestionHistory from "./CreatorSuggestionHistory";
import DraftTextSuggestions from "./DraftTextSuggestions";

export default function SuggestionComments({ submissionId, creator = true, commentPanels }: {
  submissionId: string; creator?: boolean;
  commentPanels?: { open: ReactNode; closed: ReactNode; openCount: number; closedCount: number };
}) {
  const { query, resolve } = useTextSuggestions(submissionId);
  const navigation = useSuggestionNavigation(submissionId);
  useDismissSuggestionHighlight(submissionId);
  if (query.isPending && !commentPanels) return <p role="status" className="text-xs text-muted-foreground">Loading suggested edits...</p>;
  if ((query.isError || !query.data) && !commentPanels) return <div role="alert" className="text-xs">Suggested edits could not load. <Button size="sm" variant="outline" onClick={() => void query.refetch()}>Retry</Button></div>;
  const data = query.data;
  const pending = data?.suggestions.filter(item => item.status === "PENDING") ?? [];
  const closed = data?.suggestions.filter(item => item.status !== "PENDING") ?? [];
  const card = (item: typeof pending[number]) => <TextSuggestionCard key={item.id} submissionId={submissionId} canReply={data?.can_reply ?? false} item={item}
    overlapCount={pending.filter(other => other.id !== item.id && other.applicable && suggestionsOverlap(item, other)).length}
    active={navigation.focus?.id === item.id} canResolve={creator && !!data?.can_resolve} busy={resolve.isPending || !!data?.editing}
    onSelect={() => focusSuggestion(submissionId, item.id, item.platform)} onDeselect={() => clearSuggestionFocus(submissionId)}
    onDecide={decision => resolve.mutate({ suggestion: item.id, decision })} />;
  const pendingCards = pending.map(card);
  const closedCards = closed.map(card);
  const openCount = pending.length + (commentPanels?.openCount ?? 0), closedCount = closed.length + (commentPanels?.closedCount ?? 0);
  if (!pending.length && !closed.length && !navigation.draft && !commentPanels) return null;
  return <section aria-label="Suggested edits in comments" className="min-w-0 space-y-3">
    <header className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-xs font-semibold text-muted-foreground">Suggestions and comments {openCount > 0 && "(" + openCount + ")"}</h3>
      {creator && data?.can_resolve && <CreatorSuggestionHistory submissionId={submissionId} data={data} disabled={resolve.isPending} />}
    </header>
    <Tabs key={submissionId} defaultValue="open" onValueChange={() => clearSuggestionFocus(submissionId)}>
      <TabsList aria-label="Suggestion status" className="w-full">
        <TabsTrigger value="open" className="data-[state=active]:bg-zinc-300 data-[state=active]:text-zinc-950 dark:data-[state=active]:bg-zinc-600 dark:data-[state=active]:text-white">Open suggestions ({openCount})</TabsTrigger>
        <TabsTrigger value="closed" className="data-[state=active]:bg-zinc-300 data-[state=active]:text-zinc-950 dark:data-[state=active]:bg-zinc-600 dark:data-[state=active]:text-white">Closed suggestions ({closedCount})</TabsTrigger>
      </TabsList>
      <TabsContent value="open" className="space-y-3">
        {navigation.draft && <DraftTextSuggestions {...navigation.draft} />}
        {pendingCards}
        {commentPanels?.open}
        {!openCount && !navigation.draft && <p className="py-3 text-xs text-muted-foreground">No open suggestions.</p>}
      </TabsContent>
      <TabsContent value="closed" className="space-y-3">
        {closedCards}
        {commentPanels?.closed}
        {!closedCount && <p className="py-3 text-xs text-muted-foreground">No closed suggestions.</p>}
      </TabsContent>
    </Tabs>
    {query.isError && <p role="alert" className="text-xs text-destructive">Suggested edits could not load. <button onClick={() => void query.refetch()}>Retry</button></p>}
    {resolve.error && <p role="alert" className="text-xs text-destructive">{resolve.error.message}</p>}
  </section>;
}
