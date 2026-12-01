import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTextSuggestions } from "./useTextSuggestions";
import { textSuggestionService } from "@/services/textSuggestionService";

/** Direct creator edits share the reviewer's lease and optimistic text revision. */
export function useCreatorReviewText(id: string) {
  const state = useTextSuggestions(id);
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: () => textSuggestionService.saveCreatorText(id, {
      text: state.draft!.text, html: state.draft!.html, revision: state.draft!.revision,
      edit_session: state.session.token, platform: null, groups: [],
    }),
    onSuccess: data => {
      state.session.finished(); state.cancel();
      client.setQueryData(["text-suggestions", id, ""], data);
      for (const key of ["text-suggestions", "submission", "review-queue", "submissions", "caption-review", "post-text-review", "creator-review-updates"]) {
        void client.invalidateQueries({ queryKey: key === "review-queue" || key === "submissions" ? [key] : [key, id] });
      }
      toast.success("Text saved. Reviewers will see your updated text.");
    },
  });
  const start = () => { save.reset(); void state.start(); };
  const cancel = () => { if (!save.isPending) { state.cancel(); save.reset(); } };
  const dirty = !!state.draft && (state.draft.text !== state.draft.base.text || state.draft.html !== state.draft.base.html);
  const canSave = dirty && !!state.draft?.text.trim() && !save.isPending && !state.stale && !state.session.lost && !!state.query.data?.can_edit_text;
  return { ...state, start, cancel, save, canSave };
}
