import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { textSuggestionService as service } from "@/services/textSuggestionService";
import { useTextEditSession } from "./useTextEditSession";
import type { ReviewTextValue } from "@/lib/reviewText";
import type { SuggestionGroup, TextSuggestionState } from "@/types/textSuggestion";

type Draft = ReviewTextValue & { revision: string; base: ReviewTextValue; groups: SuggestionGroup[]; direct: boolean };
export function useTextSuggestions(id: string, platform = "", enabled = true) {
  const client = useQueryClient();
  const key = ["text-suggestions", id, platform];
  const query = useQuery({ queryKey: key, queryFn: ({ signal }) => service.get(id, platform, signal), enabled, refetchInterval: 5000 });
  const [draft, setDraft] = useState<Draft | null>(null);
  const [selected, select] = useState<string | null>(null);
  const refresh = (data: TextSuggestionState) => {
    client.setQueryData(["text-suggestions", id, data.platform ?? ""], data);
    void client.invalidateQueries({ queryKey: ["text-suggestions", id] });
  };
  const session = useTextEditSession(id, platform, data => client.setQueryData(key, data));
  const notifyTextChange = (data: TextSuggestionState, accepted: boolean) => {
    for (const scope of ["submission", "submission-history", "caption-review", "post-text-review", "creator-review-updates", "review-queue", "submissions"]) {
      void client.invalidateQueries({ queryKey: scope === "submissions" || scope === "review-queue" ? [scope] : [scope, id] });
    }
    window.dispatchEvent(new CustomEvent("post-text-suggestion-resolved", { detail: { id, accepted, data } }));
  };
  const save = useMutation({
    mutationFn: () => (draft?.direct ? service.saveText : service.save)(id, { ...draft!, platform: platform || null, edit_session: session.token }),
    onSuccess: data => { session.finished(); refresh(data); if (draft?.direct) notifyTextChange(data, true); setDraft(null); toast.success(draft?.direct ? "Post text saved." : "Suggestions saved. The original text is unchanged."); },
  });
  const resolve = useMutation({
    mutationFn: ({ suggestion, decision }: { suggestion: string; decision: "ACCEPTED" | "REJECTED" | "WITHDRAWN" }) =>
      service.resolve(id, suggestion, query.data!.suggestions.find(item => item.id === suggestion)?.revision ?? query.data!.revision, decision),
    onSuccess: (data, input) => {
      refresh(data); select(null);
      notifyTextChange(data, input.decision === "ACCEPTED");
      toast.success(input.decision === "WITHDRAWN" ? "Suggestion removed. Original text unchanged." : input.decision === "ACCEPTED" ? "Change accepted." : "Change rejected. Original text kept.");

    },
  });
  const start = async (direct = false) => {
    if (draft || session.starting) return;
    save.reset();
    const data = await session.acquire();
    if (!data) return;
    const base = { text: data.text, html: data.html };
    setDraft({ ...base, base, revision: data.revision, groups: [], direct });
  };
  const update = (value: ReviewTextValue & { groups?: SuggestionGroup[] }) => setDraft(old => old && { ...old, ...value });
  const cancel = () => { if (!save.isPending) { session.release(); setDraft(null); save.reset(); } };
  const stale = !!draft && draft.revision !== query.data?.revision;
  return { query, draft, update, start, cancel, save, resolve, selected, select, stale, session };
}
