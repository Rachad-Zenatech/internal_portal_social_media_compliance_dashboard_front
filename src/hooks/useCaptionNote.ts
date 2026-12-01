import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { holdDraftTextHighlight } from "@/lib/draftTextHighlight";
import { useReviewComments } from "@/hooks/useReview";
import { captionNoteBody, selectedCaptionText } from "@/lib/captionNote";

/** A reviewer note on selected caption wording, saved through the shared comment API. */
export function useCaptionNote(submissionId: string, canComment: boolean, onSaved: (id: string) => void) {
  const contentRef = useRef<HTMLDivElement>(null);
  const [quote, setQuote] = useState("");
  const clearHighlight = useRef<(() => void) | undefined>(undefined);
  const [note, setNote] = useState("");
  const [open, setOpen] = useState(false);
  const { add } = useReviewComments(submissionId);
  useEffect(() => () => {
    clearHighlight.current?.();
    clearHighlight.current = undefined;
  }, [submissionId, canComment]);
  const captureSelection = () => {
    if (!canComment || open) return;
    const selection = window.getSelection();
    const text = selectedCaptionText(contentRef.current, selection);
    clearHighlight.current?.();
    clearHighlight.current = text && selection && contentRef.current
      ? holdDraftTextHighlight(contentRef.current, selection.getRangeAt(0).cloneRange()) : undefined;
    setQuote(text);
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
      clearHighlight.current?.();
      clearHighlight.current = undefined;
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
      clearHighlight.current?.();
      clearHighlight.current = undefined;
      window.getSelection()?.removeAllRanges();
      onSaved(saved.id);
      toast.success("Text note added.");
    } catch {
      // The shared comment mutation reports the error; retain the draft for retrying.
    }
  };
  return { contentRef, quote, note, setNote, open, onOpenChange, captureSelection, onCaptionClick, save, saving: add.isPending };
}
