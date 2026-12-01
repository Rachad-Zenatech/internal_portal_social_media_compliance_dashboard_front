import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { TeamMove } from "@/types/managerTeams";

export default function TeamMoveDialog({ move, saving, onClose, onConfirm }: {
  move: TeamMove | null; saving: boolean; onClose: () => void; onConfirm: () => void;
}) {
  if (!move) return null;
  const target = move.manager?.name ?? "Unassigned reviewers";
  const added = move.addedBrands.map((brand) => brand.name).join(", ");
  const removed = move.removedBrands.map((brand) => brand.name).join(", ");
  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Move {move.reviewer.name}?</DialogTitle><DialogDescription>From {move.fromName} to {target}. Their inherited brand access changes as soon as you confirm.</DialogDescription></DialogHeader>
        <div className="space-y-3 text-sm" aria-live="polite">
          {added && <p><span className="font-medium">Gains access:</span> {added}</p>}
          {removed && <p><span className="font-medium">Loses access:</span> {removed}</p>}
          {!added && !removed && <p>The manager changes; their available brands stay the same.</p>}
          {!move.manager && <p className="text-muted-foreground">Unassigned reviewers have no inherited brand access.</p>}
        </div>
        <DialogFooter><Button variant="outline" disabled={saving} onClick={onClose}>Cancel</Button><Button disabled={saving} onClick={onConfirm}>{saving ? "Moving…" : "Confirm move"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
