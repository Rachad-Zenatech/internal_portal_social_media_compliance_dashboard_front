import type { ReactNode } from "react";
import TextSuggestions from "./TextSuggestions";
export default function PostTextReview({ submissionId, allowEdit = false, reviewerView = false, renderText, renderBody }: {
  submissionId: string; allowEdit?: boolean; reviewerView?: boolean; missingCheck?: boolean;
  renderBody?: (body: ReactNode) => ReactNode;
  renderText?: (text: string, html?: string | null) => ReactNode;
}) {
  return <TextSuggestions submissionId={submissionId} commentsPlacement={reviewerView ? "panel" : "below"} allowEdit={allowEdit} creator={!reviewerView} renderText={renderText} renderBody={renderBody} />;
}
