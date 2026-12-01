import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { useTextSuggestions } from "@/hooks/useTextSuggestions";
import { clearSuggestionFocus, focusSuggestion, useDismissSuggestionHighlight, useSuggestionNavigation } from "@/hooks/useSuggestionNavigation";
import TextSuggestionCard from "./TextSuggestionCard";
import DraftTextSuggestions from "./DraftTextSuggestions";

export default function SuggestionComments({ submissionId, creator = true }: { submissionId: string; creator?: boolean }) {
  const { query, resolve } = useTextSuggestions(submissionId);
  const navigation = useSuggestionNavigation(submissionId);
  useDismissSuggestionHighlight(submissionId);
  if (query.isPending) return <p role="status" className="text-xs text-muted-foreground">Loading suggested edits...</p>;
  if (query.isError || !query.data) return <div role="alert" className="text-xs">Suggested edits could not load. <Button size="sm" variant="outline" onClick={() => void query.refetch()}>Retry</Button></div>;
  const data = query.data;
  const pending = data.suggestions.filter(item => item.status === "PENDING");
  const closed = data.suggestions.filter(item => item.status !== "PENDING");
  const card = (item: typeof pending[number]) => <TextSuggestionCard key={item.id} submissionId={submissionId} canReply={data.can_reply} item={item}
    active={navigation.focus?.id === item.id} canResolve={creator && data.can_resolve} busy={resolve.isPending}
    onSelect={() => focusSuggestion(submissionId, item.id, item.platform)} onDeselect={() => clearSuggestionFocus(submissionId)}
    onDecide={decision => resolve.mutate({ suggestion: item.id, decision })} />;
  const pendingCards = pending.map(card);
  const closedCards = closed.map(card);
  if (!pending.length && !closed.length && !navigation.draft) return null;
  return <section aria-label="Suggested edits in comments" className="min-w-0 space-y-3">
    <h3 className="text-xs font-semibold text-muted-foreground">Suggested edits {pending.length > 0 && "(" + pending.length + ")"}</h3>
    <Tabs key={submissionId} defaultValue="open" onValueChange={() => clearSuggestionFocus(submissionId)}>
      <TabsList aria-label="Suggestion status" className="w-full">
        <TabsTrigger value="open" className="data-[state=active]:bg-zinc-300 data-[state=active]:text-zinc-950 dark:data-[state=active]:bg-zinc-600 dark:data-[state=active]:text-white">Open suggestions ({pending.length})</TabsTrigger>
        <TabsTrigger value="closed" className="data-[state=active]:bg-zinc-300 data-[state=active]:text-zinc-950 dark:data-[state=active]:bg-zinc-600 dark:data-[state=active]:text-white">Closed suggestions ({closed.length})</TabsTrigger>
      </TabsList>
      <TabsContent value="open" className="space-y-3">
        {navigation.draft && <DraftTextSuggestions {...navigation.draft} />}
        {pendingCards}
        {!pending.length && !navigation.draft && <p className="py-3 text-xs text-muted-foreground">No open suggestions.</p>}
      </TabsContent>
      <TabsContent value="closed" className="space-y-3">
        {closedCards}
        {!closed.length && <p className="py-3 text-xs text-muted-foreground">No closed suggestions.</p>}
      </TabsContent>
    </Tabs>
    {resolve.error && <p role="alert" className="text-xs text-destructive">{resolve.error.message}</p>}
  </section>;
}
