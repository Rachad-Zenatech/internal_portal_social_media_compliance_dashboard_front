import { GripVertical } from "lucide-react";
import type { TeamPerson, TeamReviewer } from "@/types/managerTeams";

export default function ReviewerCard({ reviewer, managers, disabled, onMove, onDrag }: {
  reviewer: TeamReviewer; managers: TeamPerson[]; disabled: boolean;
  onMove: (reviewerId: string, managerId: string | null) => void;
  onDrag: (reviewerId: string | null) => void;
}) {
  const unavailable = Boolean(reviewer.manager_id && !managers.some((manager) => manager.id === reviewer.manager_id));
  const startDrag = (event: React.DragEvent) => {
    event.dataTransfer.setData("application/x-reviewer-id", reviewer.id);
    event.dataTransfer.effectAllowed = "move";
    onDrag(reviewer.id);
  };
  const changeManager = (event: React.ChangeEvent<HTMLSelectElement>) => onMove(reviewer.id, event.target.value || null);
  return (
    <li className="rounded-lg border bg-background p-3" draggable={!disabled} onDragStart={startDrag} onDragEnd={() => onDrag(null)} data-reviewer-id={reviewer.id}>
      <div className="flex items-center gap-2"><GripVertical className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" /><div className="min-w-0"><p className="truncate text-sm font-medium">{reviewer.name}</p><p className="truncate text-xs text-muted-foreground">{reviewer.email}</p></div></div>
      <label className="mt-3 block text-xs font-medium" htmlFor={`manager-${reviewer.id}`}>Assign manager</label>
      <select id={`manager-${reviewer.id}`} className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm" aria-label={`Manager for ${reviewer.name}`}
        value={reviewer.manager_id ?? ""} onChange={changeManager} disabled={disabled}>
        <option value="">Unassigned reviewers</option>
        {unavailable && <option value={reviewer.manager_id!} disabled>Manager unavailable — reassign reviewer</option>}
        {managers.map((manager) => <option key={manager.id} value={manager.id}>{manager.name}</option>)}
      </select>
    </li>
  );
}
