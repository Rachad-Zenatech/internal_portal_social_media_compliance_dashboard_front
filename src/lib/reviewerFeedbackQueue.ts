import type { SubmissionSummary } from "@/types/submission";

/** Visibility is enforced by the API; match the Screener's Awaiting feedback status, not decision permissions. */
export function isAwaitingPostFeedback(post: Pick<SubmissionSummary, "status">) {
  return post.status === "IN_REVIEW";
}
