import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

export default function ConfirmSuggestionRemoval({ open, onOpenChange, onConfirm, busy }: {
  open: boolean; onOpenChange: (open: boolean) => void; onConfirm: () => void; busy: boolean;
}) {
  return <AlertDialog open={open} onOpenChange={onOpenChange}>
    <AlertDialogContent data-suggestion-dialog>
      <AlertDialogHeader>
        <AlertDialogTitle>Remove this suggestion?</AlertDialogTitle>
        <AlertDialogDescription>Are you sure you want to remove this suggestion? The post's text will stay unchanged.</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
        <AlertDialogAction disabled={busy} onClick={onConfirm}>Remove suggestion</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>;
}
