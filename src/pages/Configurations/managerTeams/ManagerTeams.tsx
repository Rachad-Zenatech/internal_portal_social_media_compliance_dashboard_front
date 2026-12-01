import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useManagerTeams } from "@/hooks/useManagerTeams";
import TeamGroup from "./TeamGroup";
import TeamMoveDialog from "./TeamMoveDialog";
import UserBrandAccess from "./UserBrandAccess";

export default function ManagerTeams() {
  const state = useManagerTeams();
  const { query, filtered } = state;
  if (query.isLoading) return <p role="status" className="p-8 text-center text-muted-foreground">Loading manager teams…</p>;
  if (query.isError || !query.data) return <div role="alert" className="space-y-3 p-6"><p>Couldn’t load manager teams.</p><Button onClick={() => query.refetch()}>Retry</Button></div>;
  const data = query.data;
  const locked = state.move.isPending || Boolean(state.pending);
  const editingName = data.managers.find((manager) => manager.id === state.editingManager)?.name ?? "Manager";
  const confirmMove = () => { if (state.pending) state.move.mutate(state.pending); };
  const groupProps = { managers: data.managers, brands: data.brands, dragging: state.dragging, disabled: locked, onMove: state.requestMove, onDrag: state.setDragging, onEditBrands: state.setEditingManager };
  return (
    <div className="space-y-5 pb-6">
      <header className="space-y-2"><h1 className="text-2xl font-semibold">Manager teams</h1><p className="max-w-3xl text-sm text-muted-foreground">Drag a reviewer onto a manager’s card, or use Assign manager. Reviewers inherit their manager’s brands. Every move is confirmed before saving.</p></header>
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted-foreground">{data.managers.length} managers · {data.reviewers.length} reviewers · {data.creator_count} independent creators</p><Input value={state.search} onChange={(event) => state.setSearch(event.target.value)} placeholder="Search managers or reviewers…" aria-label="Search teams" className="max-w-sm" /></div>
      {!data.managers.length && <p role="status" className="rounded-lg border border-dashed p-4 text-sm">No managers yet. Assign the Content Manager role under Roles & access, then select their brands here.</p>}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(240px,0.8fr)_minmax(0,2fr)]">
        <TeamGroup manager={null} reviewers={filtered.unassigned} {...groupProps} />
        <div className="grid items-start gap-4 xl:grid-cols-2">{filtered.groups.map((group) => <TeamGroup key={group.manager.id} {...group} {...groupProps} />)}</div>
      </div>
      <aside className="rounded-xl border bg-muted/30 p-4 text-sm"><h2 className="font-medium">Creators stay independent</h2><p className="mt-1 text-muted-foreground">Creators keep their own brand access under Roles & access. Only reviewers appear in manager teams. To add a new manager or reviewer, assign their role there first.</p></aside>
      <TeamMoveDialog move={state.pending} saving={state.move.isPending} onClose={() => state.setPending(null)} onConfirm={confirmMove} />
      <Dialog open={Boolean(state.editingManager)} onOpenChange={(open) => { if (!open) state.setEditingManager(null); }}>
        <DialogContent><DialogHeader><DialogTitle>Brands for {editingName}</DialogTitle><DialogDescription>Changes apply to this manager and all reviewers in their team.</DialogDescription></DialogHeader>{state.editingManager && <UserBrandAccess key={state.editingManager} userId={state.editingManager} />}</DialogContent>
      </Dialog>
    </div>
  );
}
