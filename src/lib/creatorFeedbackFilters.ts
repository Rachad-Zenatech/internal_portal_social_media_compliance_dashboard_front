import type { CalendarSubmission } from "@/types/submissionSchedule";
import { stageOf } from "./submissionSchedule";

export type CreatorFeedbackStage = "DRAFT" | "AWAITING_FEEDBACK" | "FEEDBACK_COMPLETE" | "SCHEDULED";

export const CREATOR_FEEDBACK_FILTERS: { value: "" | CreatorFeedbackStage; label: string }[] = [
  { value: "", label: "All" },
  { value: "DRAFT", label: "Drafts" },
  { value: "AWAITING_FEEDBACK", label: "Awaiting feedback" },
  { value: "FEEDBACK_COMPLETE", label: "Feedback complete" },
  { value: "SCHEDULED", label: "Scheduled" },
];

/** Feedback filters describe whose turn it is without changing stored post or script statuses. */
export function creatorFeedbackStage(post: Pick<CalendarSubmission,
  "status" | "publish_after_changes" | "script_status" | "script_send_status" | "calendar_scheduled_for"
>): CreatorFeedbackStage {
  if (stageOf(post) === "SCHEDULED") return "SCHEDULED";
  if (post.status === "IN_REVIEW") return "AWAITING_FEEDBACK";
  if (post.status !== "DRAFT") return "FEEDBACK_COMPLETE";
  if (post.script_send_status === "PROCESSING" || post.script_status === "IN_REVIEW") return "AWAITING_FEEDBACK";
  if (["APPROVED", "EDITS_PROPOSED", "CHANGES_REQUESTED"].includes(post.script_status ?? "")) return "FEEDBACK_COMPLETE";
  return "DRAFT";
}
