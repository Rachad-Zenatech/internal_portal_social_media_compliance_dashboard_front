import SubmissionPageHeader from "./SubmissionPageHeader";
import PostApprovalSuggestionNotice from "./PostApprovalSuggestionNotice";
import ReviewConversation from "./ReviewConversation";
import TextSuggestions from "./TextSuggestions";
import { usePostApprovalSuggestions } from "@/hooks/usePostApprovalSuggestions";
import type { Submission } from "@/types/submission";

/** Compose existing collaboration tools without opening media or submission settings for editing. */
export default function CreatorLiveReview({ post }: { post: Submission }) {
  const access = usePostApprovalSuggestions(post);
  return <div className="mx-auto w-full max-w-[1440px] space-y-4 pb-6">
    <SubmissionPageHeader referenceCode={post.reference_code} submissionId={post.id} />
    <section aria-label="Live text review" className="space-y-3 rounded-xl border bg-blue-500/5 p-4">
      <h2 className="text-base font-semibold">Work on text together</h2>
      <p className="text-sm text-muted-foreground">Edit and save post text, read feedback, reply, and accept or reject suggestions while reviewers continue their review. Saved text is shared with reviewers during the feedback window.</p>
      <p className="text-xs text-muted-foreground">Images, videos, attachments, and post settings stay locked during feedback. After the deadline, you can make final changes and publish without another review.</p>
      <PostApprovalSuggestionNotice access={access} />
      {!access.open && <p role="status" className="text-sm">Feedback has closed. Preparing your final editing and publishing steps.</p>}
    </section>
    <ReviewConversation submissionId={post.id} files={post.files} caption={post.caption_text ?? ""}
      canReply={access.canComment} emptyText="No comments yet. You and the reviewers can discuss the post here."
      textContent={<TextSuggestions submissionId={post.id} creator allowEdit={access.canComment} commentsPlacement="panel" />} />
  </div>;
}
