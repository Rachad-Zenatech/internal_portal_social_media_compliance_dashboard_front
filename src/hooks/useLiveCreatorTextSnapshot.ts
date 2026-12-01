import { useLayoutEffect, useRef, type MutableRefObject } from "react";
import type { Submission } from "@/types/submission";

/** Carry the latest live-review text into the unlocked form without overwriting later drafts. */
export function useLiveCreatorTextSnapshot(post: Submission | null, pendingHtml: MutableRefObject<string | null>, setText: (text: string) => void, setPlatforms: (value: Record<string, string>) => void, onReleased: (post: Submission) => void) {
  const last = useRef<{ id: string; status: string } | null>(null);
  useLayoutEffect(() => {
    if (!post) return;
    if (post.status === "IN_REVIEW" || (last.current?.id === post.id && last.current.status === "IN_REVIEW")) {
      pendingHtml.current = post.caption_html ?? "";
      setText(post.caption_text ?? ""); setPlatforms(post.platform_captions ?? {});
    }
    if (last.current?.id === post.id && last.current.status === "IN_REVIEW" && post.status !== "IN_REVIEW") onReleased(post);
    last.current = { id: post.id, status: post.status };
  }, [post, pendingHtml, setText, setPlatforms, onReleased]);
}
