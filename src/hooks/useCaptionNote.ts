import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { holdDraftTextHighlight } from "@/lib/draftTextHighlight";
import { useReviewComments } from "@/hooks/useReview";
import { captionNoteBody, selectedCaptionText } from "@/lib/captionNote";

/** A reviewer note on selected caption wording, saved through the shared comment API. */
export function useCaptionNote(submissionId: string, canComment: boolean, onSaved: (id: string) => void) {
  const contentRef = useRef<HTMLDivElement>(null);
  const [quote, setQuote] = useState("");
  const [selectedRange, setSelectedRange] = useState<Range | null>(null);
  const [note, setNote] = useState("");
  const [open, setOpen] = useState(false);
  const { add } = useReviewComments(submissionId);
  useEffect(() => {
    if (!open || !canComment || !selectedRange || !contentRef.current) return;
    return holdDraftTextHighlight(contentRef.current, selectedRange);
  }, [open, canComment, selectedRange]);
  const captureSelection = () => {
    if (!canComment || open) return;
    const selection = window.getSelection();
    const text = selectedCaptionText(contentRef.current, selection);
    setQuote(text);
    setSelectedRange(text && selection ? selection.getRangeAt(0).cloneRange() : null);
  };
  const onCaptionClick = (event: { stopPropagation: () => void }) => {
    if (selectedCaptionText(contentRef.current, window.getSelection())) event.stopPropagation();
  };
  const onOpenChange = (next: boolean) => {
    if (add.isPending) return;
    if (next && (!canComment || !quote)) return;
    setOpen(next);
    if (!next) {
      setNote("");
      setQuote("");
      setSelectedRange(null);
      window.getSelection()?.removeAllRanges();
    }
  };
  const save = async () => {
    if (!canComment || !quote || !note.trim() || add.isPending) return;
    try {
      const saved = await add.mutateAsync({ body: captionNoteBody(quote, note), category: "NOTE" });
      setOpen(false);
      setNote("");
      setQuote("");
      setSelectedRange(null);
      window.getSelection()?.removeAllRanges();
      onSaved(saved.id);
      toast.success("Text note added.");
    } catch {
      // The shared comment mutation reports the error; retain the draft for retrying.
    }
  };
  return { contentRef, quote, note, setNote, open, onOpenChange, captureSelection, onCaptionClick, save, saving: add.isPending };
}
