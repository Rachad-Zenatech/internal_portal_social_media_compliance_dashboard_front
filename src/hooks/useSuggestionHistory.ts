import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { textSuggestionService } from "@/services/textSuggestionService";

/** Restore a saved creator decision; the server rejects stale or conflicting history. */
export function useSuggestionHistory(id: string, revision?: string | null) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (action: "UNDO" | "REDO") => textSuggestionService.history(id, action, revision!),
    onSuccess: (data, action) => {
      client.setQueryData(["text-suggestions", id, data.platform ?? ""], data);
      for (const scope of ["text-suggestions", "submission", "submission-history", "caption-review", "post-text-review", "creator-review-updates", "review-queue", "submissions"]) {
        void client.invalidateQueries({ queryKey: scope === "submissions" || scope === "review-queue" ? [scope] : [scope, id] });
      }
      window.dispatchEvent(new CustomEvent("post-text-suggestion-resolved", { detail: { id, accepted: true, data } }));
      toast.success(action === "UNDO" ? "Suggestion decision undone." : "Suggestion decision redone.");
    },
    onError: () => { void client.invalidateQueries({ queryKey: ["text-suggestions", id] }); },
  });
}
