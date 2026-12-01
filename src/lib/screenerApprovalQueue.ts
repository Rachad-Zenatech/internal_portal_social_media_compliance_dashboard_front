import { reviewOutcomeStatus } from "./reviewOutcome";
import type { SproutRecord } from "@/lib/contentCalendar";
import type { ReviewQueueItem } from "@/types/submission";

export type ScreenerTab = "awaiting_feedback" | "feedback_complete" | "done";

/** Approval alone leaves the post with its creator; only their scheduling confirmation moves it. */
export function splitApprovedQueue(posts: ReviewQueueItem[], sent: Record<string, SproutRecord>) {
  const approved: ReviewQueueItem[] = [];
  const scheduled: ReviewQueueItem[] = [];
  for (const post of posts) {
    if (reviewOutcomeStatus(post) !== "APPROVED") continue;
    const record = sent[`sub-${post.id}`];
    const when = record?.scheduled_for ?? post.publish_at;
    const isScheduled = Boolean(post.status === "APPROVED" && record && when && Number.isFinite(Date.parse(when)));
    if (isScheduled) scheduled.push({ ...post, publish_at: when });
    else approved.push(post);
  }
  return { approved, scheduled };
}

/** Keep completed feedback visible until the creator confirms scheduling. */
export function splitFeedbackQueue(posts: ReviewQueueItem[], sent: Record<string, SproutRecord>) {
  const finished = posts.filter((post) => ["CHANGES_REQUESTED", "APPROVED", "REJECTED"].includes(post.status));
  const { scheduled } = splitApprovedQueue(finished, sent);
  const scheduledIds = new Set(scheduled.map((post) => post.id));
  return { completed: finished.filter((post) => !scheduledIds.has(post.id)), scheduled };
}
