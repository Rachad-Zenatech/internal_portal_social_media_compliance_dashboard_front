import { Lock } from "lucide-react";
import { CREATOR_FEEDBACK_FILTERS, creatorFeedbackStage, type CreatorFeedbackStage } from "@/lib/creatorFeedbackFilters";
import { creatorPreparationSteps } from "@/lib/revisionSteps";
import { isScriptPreparation } from "@/lib/submissionProgress";
import type { CalendarSubmission } from "@/types/submissionSchedule";

const tones: Record<CreatorFeedbackStage, string> = {
  DRAFT: "bg-slate-100 text-slate-700 dark:bg-slate-500/15 dark:text-slate-300",
  AWAITING_FEEDBACK: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300",
  FEEDBACK_COMPLETE: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  SCHEDULED: "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
};

export function CreatorFeedbackBadge({ post, compact = false }: { post: CalendarSubmission; compact?: boolean }) {
  const stage = creatorFeedbackStage(post);
  const label = CREATOR_FEEDBACK_FILTERS.find(filter => filter.value === stage)?.label;
  const size = compact ? "px-2 py-0.5 text-xs font-medium" : "px-3 py-1 text-xs font-semibold 2xl:px-4 2xl:py-1.5 2xl:text-sm";
  return <span className={"inline-flex items-center gap-1.5 whitespace-nowrap rounded-full " + size + " " + tones[stage]}>
    {!compact && post.steps?.locked && <Lock className="h-3 w-3" />}{label}
  </span>;
}

export default function CreatorFeedbackStatus({ post }: { post: CalendarSubmission }) {
  const stage = creatorFeedbackStage(post);
  const locked = !!post.steps?.locked;
  const next = stage === "DRAFT" && !locked && !post.steps?.ready_to_send
    ? creatorPreparationSteps(isScriptPreparation(post), post.steps?.revision).find(step => step.key === post.steps?.next)?.label : null;
  const note = stage === "FEEDBACK_COMPLETE"
    ? isScriptPreparation(post) ? "Review script feedback and continue" : "Review feedback, edit and publish"
    : stage === "AWAITING_FEEDBACK" ? "Sent for feedback" : null;
  return <div className="flex min-w-[130px] flex-[1_1_150px] flex-col items-start gap-1.5">
    <CreatorFeedbackBadge post={post} />
    {next && <span className="text-xs leading-snug text-muted-foreground 2xl:text-sm">Next: {next}</span>}
    {note && <span className="text-xs leading-snug text-muted-foreground 2xl:text-sm">{note}</span>}
  </div>;
}
