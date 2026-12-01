import { useEffect } from "react";
import { watchCommentOutside } from "@/lib/commentSelection";
import { useReviewComments } from "@/hooks/useReview";
import { captionNoteExcerpt, highlightCaptionNote } from "@/lib/captionNote";
import type { ReviewComment } from "@/types/submission";

/** Keep caption highlights tied to comment selection, clearing text and image selection when clicking elsewhere. */
export function useCaptionCommentSelection(submissionId: string, activeId: string | null, setActive: (id: string | null) => void) {
  const { comments } = useReviewComments(submissionId);
  const body = comments.find((comment) => comment.id === activeId)?.body;
  useEffect(() => {
    if (!activeId || !body) return;
    const clear = highlightCaptionNote(submissionId, body);
    if (!clear) return;
    return clear;
  }, [submissionId, activeId, body]);
  useEffect(() => {
    if (!activeId) return;
    return watchCommentOutside(activeId, () => setActive(null));
  }, [activeId, setActive]);
  const selectComment = (comment: ReviewComment) => {
    setActive(captionNoteExcerpt(comment.body) ? comment.id : activeId === comment.id ? null : comment.id);
  };
  return { comments, selectComment };
}
