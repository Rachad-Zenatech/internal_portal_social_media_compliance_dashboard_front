import type { SubmissionStage as Stage } from "@/types/submissionSchedule";

export const CREATOR_STAGE_STYLES: Record<Stage, { label: string; pill: string }> = {
  DRAFT: { label: "Drafts", pill: "bg-slate-100 text-slate-700 dark:bg-slate-500/15 dark:text-slate-300" },
  IN_REVIEW: { label: "Awaiting feedback", pill: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300" },
  CHANGES_REQUESTED: { label: "Feedback complete", pill: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300" },
  APPROVED: { label: "Feedback complete", pill: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" },
  SCHEDULED: { label: "Scheduled", pill: "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300" },
  REJECTED: { label: "Feedback complete", pill: "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300" },
};

export const CREATOR_FEEDBACK_PILLS = {
  DRAFT: CREATOR_STAGE_STYLES.DRAFT,
  AWAITING_FEEDBACK: CREATOR_STAGE_STYLES.IN_REVIEW,
  FEEDBACK_COMPLETE: CREATOR_STAGE_STYLES.APPROVED,
  SCHEDULED: CREATOR_STAGE_STYLES.SCHEDULED,
};
