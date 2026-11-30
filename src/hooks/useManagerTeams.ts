import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { managerTeamService } from "@/services/managerTeamService";
import { planTeamMove } from "@/lib/managerTeams";
import type { TeamMove } from "@/types/managerTeams";

export function useManagerTeams() {
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["reviewer-teams"], queryFn: managerTeamService.list, staleTime: 0, refetchInterval: 30_000 });
  const [search, setSearch] = useState("");
  const [pending, setPending] = useState<TeamMove | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [editingManager, setEditingManager] = useState<string | null>(null);
  const refresh = () => {
    for (const key of ["reviewer-teams", "userBrands", "users", "submission-options", "brand-review-routing", "review-queue", "submissions"]) {
      void client.invalidateQueries({ queryKey: [key] });
    }
  };
  const move = useMutation({
    mutationFn: managerTeamService.move,
    onSuccess: () => { setPending(null); refresh(); toast.success("Reviewer team updated. Brand access now follows their manager."); },
    onError: (error: Error) => { refresh(); setPending(null); toast.error(error.message); },
  });
  const requestMove = (reviewerId: string, managerId: string | null) => {
    setDragging(null);
    if (query.data && !move.isPending && !pending) setPending(planTeamMove(query.data, reviewerId, managerId));
  };
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    const matches = (person: { name: string; email: string }) => `${person.name} ${person.email}`.toLowerCase().includes(term);
    const managers = query.data?.managers ?? [];
    const reviewers = query.data?.reviewers ?? [];
    return {
      groups: managers.map((manager) => ({ manager, reviewers: reviewers.filter((person) => person.manager_id === manager.id && (matches(manager) || matches(person))) }))
        .filter((group) => !term || matches(group.manager) || group.reviewers.length > 0),
      unassigned: reviewers.filter((person) => !managers.some((manager) => manager.id === person.manager_id) && matches(person)),
    };
  }, [query.data, search]);
  return { query, search, setSearch, pending, setPending, dragging, setDragging, editingManager, setEditingManager, move, requestMove, filtered };
}
