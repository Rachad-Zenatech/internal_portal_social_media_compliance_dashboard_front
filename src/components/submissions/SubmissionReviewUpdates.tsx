import CreatorFlagOutcomes from "./CreatorFlagOutcomes";
import TextSuggestions from "./TextSuggestions";
import { useTextSuggestions } from "@/hooks/useTextSuggestions";
import { CheckCircle2 } from "lucide-react";
import { StepFooter } from "./PostStepNav";

interface Props {
  suggestions: boolean; textOnly: boolean; submissionId: string | null; version: number; hasFeedback: boolean; onPublish?: () => void; onContinue: () => void;
}
export default function SubmissionReviewUpdates(props: Props) {
  if (!props.suggestions) return null;
  return <div className="space-y-4">
    {props.submissionId && <CreatorFlagOutcomes submissionId={props.submissionId} currentVersion={props.version} />}
    {props.submissionId && <CreatorTextReview {...props} submissionId={props.submissionId} />}
  </div>;
}

function CreatorTextReview(props: Props & { submissionId: string }) {
  const { query } = useTextSuggestions(props.submissionId);
  if (query.isPending || query.isError) return <TextSuggestions submissionId={props.submissionId} creator />;
  const pending = query.data?.pending_count ?? 0;
  const clear = !props.hasFeedback && !query.data?.suggestions.length;
  return <div className="space-y-4">
    <TextSuggestions submissionId={props.submissionId} creator />
    {pending > 0 && <p className="rounded-lg bg-blue-50 p-3 text-sm text-blue-950">Review the {pending} suggested changes. You can accept or reject each one, or continue without applying them.</p>}
    <ReviewNextStep clear={clear} onContinue={props.onPublish || props.onContinue} publish={!!props.onPublish} />
  </div>;
}

function ReviewNextStep({ clear, onContinue, publish }: { clear: boolean; onContinue: () => void; publish: boolean }) {
  return <div className="space-y-4">
    {clear && <div className="flex items-start gap-3 rounded-xl border border-green-300 bg-green-50 p-5 text-green-950 dark:bg-green-950 dark:text-green-100"><CheckCircle2 className="size-6 shrink-0" /><div><h2 className="text-lg font-semibold">Good to post!</h2><p className="text-sm">No suggestions or text edits. Your existing checks can be reused while the content stays unchanged. Confirm your publish date before publishing.</p></div></div>}
    <StepFooter next={{ label: publish ? "Continue to publish (changes optional)" : "Review or edit post", onClick: onContinue }} />

  </div>;
}
