import type { ReactNode } from "react";
import { MessageSquarePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCaptionNote } from "@/hooks/useCaptionNote";
import { captionTextId } from "@/lib/captionNote";
import CaptionNoteDialog from "./CaptionNoteDialog";

export default function ReviewerTextNotes({ submissionId, canComment, textOnly, onSaved, children }: {
  submissionId: string; canComment: boolean; textOnly: boolean; onSaved: () => void; children: ReactNode;
}) {
  const note = useCaptionNote(submissionId, canComment, onSaved);
  return (
    <div className="space-y-2">
      <div ref={note.contentRef} id={textOnly ? captionTextId(submissionId) : undefined}
        onMouseUp={note.captureSelection} onKeyUp={note.captureSelection}
        onTouchEnd={note.captureSelection} onClickCapture={note.onCaptionClick}>
        {children}
      </div>
      {canComment && <Button type="button" variant="outline" size="sm" className="gap-1.5"
        disabled={!note.quote} onMouseDown={(event) => event.preventDefault()} onClick={() => note.onOpenChange(true)}>
        <MessageSquarePlus className="size-3.5" /> Comment on selected text
      </Button>}
      <CaptionNoteDialog open={note.open} onOpenChange={note.onOpenChange} quote={note.quote}
        note={note.note} onNote={note.setNote} saving={note.saving} onSave={note.save} />
    </div>
  );
}
