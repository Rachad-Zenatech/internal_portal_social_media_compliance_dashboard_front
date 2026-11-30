import type { ComponentProps, ReactNode } from "react";
import MarkedReviewerCaption from "./MarkedReviewerCaption";
import ReviewerCaption from "./ReviewerCaption";
import ReviewerTextNotes from "./ReviewerTextNotes";
import PostTextReview from "@/components/submissions/PostTextReview";
import PlatformCaptionsView from "@/components/submissions/PlatformCaptionsView";
import type { ReviewQueueItem } from "@/types/submission";

export default function ReviewerPostText({ post, canComment, captionProps }: {
  post: ReviewQueueItem; canComment: boolean;
  captionProps: Omit<ComponentProps<typeof MarkedReviewerCaption>, "text" | "html">;
}) {
  const renderCaption = (text: string, html: string | null | undefined, showFlags: boolean) => (
    <MarkedReviewerCaption {...captionProps} text={text} html={html} terms={showFlags ? captionProps.terms : []} />
  );
  const renderBody = (body: ReactNode) => (
    <ReviewerTextNotes submissionId={post.id} canComment={canComment} textOnly={post.content_type === "TEXT_POST"} onSaved={captionProps.onComment}>{body}</ReviewerTextNotes>
  );
  return (
    <>
      {post.content_type === "TEXT_POST" ? <>
        <PostTextReview reviewerView missingCheck={!post.latest_check} key={post.id} submissionId={post.id} allowEdit={canComment} renderBody={renderBody} renderText={(text, html) => renderCaption(text, html, text === (post.caption_text ?? ""))} />
      </> : <ReviewerCaption key={`${post.id}:${post.current_version}`} submissionId={post.id} canComment={canComment} renderBody={renderBody} captionText={post.caption_text ?? ""}>{renderCaption}</ReviewerCaption>}
      <PlatformCaptionsView platforms={post.platforms} captions={post.platform_captions} mainCaption={post.caption_text} />
    </>
  );
}
