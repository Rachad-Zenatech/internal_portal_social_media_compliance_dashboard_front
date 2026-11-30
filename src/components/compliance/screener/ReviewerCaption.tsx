import type { ReactNode } from "react";
import TextSuggestions from "@/components/submissions/TextSuggestions";
import { captionTextId } from "@/lib/captionNote";
export default function ReviewerCaption({ submissionId, canComment, children, renderBody }: {
  submissionId: string; canComment: boolean; captionText: string;
  renderBody?: (body: ReactNode) => ReactNode;
  children: (text: string, html: string | null | undefined, showFlags: boolean) => ReactNode;
}) {
  return <div id={captionTextId(submissionId)} className="min-w-0">
    <TextSuggestions submissionId={submissionId} commentsPlacement="panel" allowEdit={canComment} renderText={children} renderBody={renderBody} />
  </div>;
}
