import { Button } from "@/components/ui/button";
import type { TeamBrand, TeamPerson, TeamReviewer } from "@/types/managerTeams";
import ReviewerCard from "./ReviewerCard";

export default function TeamGroup({ manager, reviewers, managers, brands, dragging, disabled, onMove, onDrag, onEditBrands }: {
  manager: TeamPerson | null; reviewers: TeamReviewer[]; managers: TeamPerson[]; brands: TeamBrand[];
  dragging: string | null; disabled: boolean;
  onMove: (reviewerId: string, managerId: string | null) => void;
  onDrag: (id: string | null) => void; onEditBrands: (id: string) => void;
}) {
  const title = manager?.name ?? "Unassigned reviewers";
  const managerId = manager?.id ?? null;
  const brandNames = brands.filter((brand) => manager?.brand_codes.includes(brand.code)).map((brand) => brand.name).join(", ");
  const drop = (event: React.DragEvent) => {
    event.preventDefault();
    const id = event.dataTransfer.getData("application/x-reviewer-id");
    if (!disabled && id) onMove(id, managerId);
  };
  const allowDrop = (event: React.DragEvent) => { if (!disabled && dragging) { event.preventDefault(); event.dataTransfer.dropEffect = "move"; } };
  const zoneClass = dragging && !disabled ? "border-primary/60 bg-primary/5" : "border-border bg-card";
  return (
    <section className={`min-w-0 space-y-3 rounded-xl border-2 p-4 transition-colors ${zoneClass}`} aria-label={title} onDragOver={allowDrop} onDrop={drop} data-team-id={managerId ?? "unassigned"}>
      <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h3 className="break-words font-semibold">{title} <span className="text-sm font-normal text-muted-foreground">({reviewers.length})</span></h3>{manager && <p className="truncate text-xs text-muted-foreground">{manager.email}</p>}</div>
        {manager && <Button variant="outline" size="sm" disabled={disabled} onClick={() => onEditBrands(manager.id)}>Edit brands</Button>}
      </div>
      <p className="text-xs text-muted-foreground">{manager ? brandNames || "No brands assigned. This team has no inherited brand access." : "Drop a reviewer here to remove their manager and inherited brand access."}</p>
      <ul className="space-y-2">
        {reviewers.map((reviewer) => <ReviewerCard key={reviewer.id} reviewer={reviewer} managers={managers} disabled={disabled} onMove={onMove} onDrag={onDrag} />)}
      </ul>
      {!reviewers.length && <p className="rounded-lg border border-dashed px-3 py-6 text-center text-sm text-muted-foreground">{dragging ? "Drop reviewer here" : "No matching reviewers. Drag one here or use their Assign manager dropdown."}</p>}
    </section>
  );
}
