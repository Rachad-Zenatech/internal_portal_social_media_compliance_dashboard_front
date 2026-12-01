import { useNavigate } from "react-router-dom";
import { formatDistanceToNow } from "@/lib/userDates";
import { FilePen, MessageSquareWarning } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { DueKind, ReviewJob } from "@/types/submission";

export interface ReviewTarget {
  id: string;
  reference_code: string;
  title: string;
  status: string;
  current_version: number;
  platforms: string[];
  publish_at?: string | null;
  due_at?: string | null;
  due_kind?: DueKind | null;
  can_review?: boolean;
  /** False when final approval is with someone else (see approver_names). Defaults to allowed. */
  can_approve?: boolean;
  approver_names?: string[];
  /** Critical flags nobody has dismissed, shown as guidance during review. */
  open_critical_flags?: number;
  /** The score counting only flags nobody has dismissed, for reviewer reference. */
  approval_score?: number | null;
  min_approval_score?: number;
  score?: number | null;
  /** Rules the automated check can't test from text; listed as reminders for the reviewer. */
  manual_rules?: { rule_number: string; title: string }[];
  /** The AI review could not finish; checking is optional during human review. */
  ai_unavailable?: boolean;
  /** The post is still being read, so there's no score yet. */
  analysis_pending?: boolean;
  /** The viewer may hand it to another reviewer (they stay on it and can still decide). */
  can_delegate?: boolean;
  brand_code?: string | null;
  brand_codes?: string[];
  /** Who it was sent to, so the delegate picker leaves them out. */
  reviewer_ids?: string[];
  created_by?: string | null;
}

export default function ReviewDecisionPanel({ target }: {
  target: ReviewTarget;
  compact?: boolean;
  layout?: "panel" | "bar" | "inline";
}) {
  if (target.status !== "IN_REVIEW") return null;
  return <p className="text-xs text-muted-foreground">Leave suggestions in the comments until the feedback deadline. The creator decides which suggestions to use.</p>;
}

export function ChangesRequestedBanner({
  submissionId,
  job,
  openComments,
  canEdit,
}: {
  submissionId: string;
  job?: ReviewJob | null;
  openComments: number;
  canEdit: boolean;
}) {
  const navigate = useNavigate();
  return (
    <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 space-y-2">
      <p className="flex items-center gap-1.5 text-sm font-semibold text-amber-900 dark:text-amber-100">
        <MessageSquareWarning className="w-4 h-4" /> Feedback window complete
        {job?.decided_by_name && <span className="font-normal text-muted-foreground"> by {job.decided_by_name}</span>}
        {job?.decided_at && <span className="font-normal text-muted-foreground"> · {formatDistanceToNow(new Date(job.decided_at), { addSuffix: true })}</span>}
      </p>
      {job?.decision_notes && <p className="text-sm text-foreground whitespace-pre-wrap">"{job.decision_notes}"</p>}
      <p className="text-xs text-muted-foreground">
        {openComments > 0 ? `${openComments} comment${openComments === 1 ? "" : "s"} still open. ` : ""}
        Suggestions are optional. Make any changes you choose, or continue to publishing without changes.
      </p>
      {canEdit && (
        <Button size="sm" className="text-xs gap-1.5" onClick={() => navigate(`/submissions/new?id=${submissionId}`)}>
          <FilePen className="w-3.5 h-3.5" /> Review feedback & publish
        </Button>
      )}
    </div>
  );
}
