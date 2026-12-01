import type { ReviewComment } from "@/types/submission";

/** Deleted takes precedence when a comment was resolved before it was deleted. */
export function commentStatus(comment: Pick<ReviewComment, "resolved_at" | "deleted_at">): "Deleted" | "Resolved" | null {
  return comment.deleted_at ? "Deleted" : comment.resolved_at ? "Resolved" : null;
}
