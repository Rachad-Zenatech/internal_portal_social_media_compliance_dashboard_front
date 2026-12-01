import ReviewConversation from "./ReviewConversation";
import SubmissionPageHeader from "./SubmissionPageHeader";
import PostStepNav from "./PostStepNav";
import PostApprovalSuggestionNotice from "./PostApprovalSuggestionNotice";
import { usePostApprovalSuggestions } from "@/hooks/usePostApprovalSuggestions";
import { submissionRevisionSteps, type EditorStep } from "@/lib/submissionRevisionSteps";
import type { Submission } from "@/types/submission";
import type { SubmissionOptions } from "@/types/submission";
import { useState } from "react";
import InReviewPostDetails from "./InReviewPostDetails";

/** Details can be read during review; analysis and publishing stay unavailable. */
export default function InReviewCreatorWorkspace({ post, options }: { post: Submission; options?: SubmissionOptions }) {
  const [step, setStep] = useState<"suggestions" | "details">("suggestions");
  const timing = usePostApprovalSuggestions(post);
  const steps = submissionRevisionSteps(post.content_type === "TEXT_POST", true).map(item => item.key === "details" ? { ...item, purpose: "View the saved post details. All fields and attached media are read only during review." } : item);
  const shut = Object.fromEntries(steps.filter(item => item.key !== "suggestions" && item.key !== "details").map(item => [item.key, "Available after the review deadline."]));
  const go = (target: EditorStep) => { if (target === "suggestions" || target === "details") setStep(target); };
  return <main className="mx-auto w-full max-w-[1440px] space-y-4 pb-6">
    <SubmissionPageHeader referenceCode={post.reference_code} submissionId={post.id} />
    <PostStepNav<EditorStep> steps={steps} current={step} states={{}} shut={shut} onGo={go} />
    <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-950 dark:bg-muted dark:text-foreground">
      <h1 className="font-semibold">Review in progress</h1>
      <p className="mt-1">Read comments as they arrive, accept or reject suggested edits, and edit your text. Reviewers see your saved updates. Photos and other post details stay locked.</p>
      <p className="mt-1">Open Make the changes to view post details in read-only mode. Compliance, sentiment and publishing open after the review deadline.</p>
    </div>
    <div hidden={step !== "suggestions"}><ReviewConversation submissionId={post.id} caption={post.caption_text ?? ""} files={post.files} canReply liveTextEditing
      emptyText="No comments yet. Reviewers' comments and suggestions will appear here." /></div>
    {step === "details" && <InReviewPostDetails post={post} options={options} />}
    <PostApprovalSuggestionNotice access={timing} creator />
  </main>;
}
