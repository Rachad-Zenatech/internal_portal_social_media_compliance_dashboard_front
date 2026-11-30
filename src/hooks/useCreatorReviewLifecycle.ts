import { useEffect, useRef } from "react";
import type { Submission } from "@/types/submission";

export function isLiveReviewHandoff(before: Submission | null, after: Submission) {
  return before?.id === after.id && before.status === "IN_REVIEW" && before.can_join_live_review === true && after.status !== "IN_REVIEW";
}

/** Refresh the final editing form once at handoff, without overwriting later unsaved edits. */
export function useCreatorReviewLifecycle(post: Submission | null, onStatus: (status: Submission["status"]) => void,
  onReadOnly: (readOnly: boolean) => void, onHandoff: (post: Submission) => void) {
  const previous = useRef<Submission | null>(null);
  const latest = useRef(onHandoff);
  latest.current = onHandoff;
  useEffect(() => {
    if (!post) return;
    onStatus(post.status);
    onReadOnly(!post.can_edit);
    if (isLiveReviewHandoff(previous.current, post)) latest.current(post);
    previous.current = post;
  }, [post, onStatus, onReadOnly]);
}
