import type { ManagerReviewGroup } from "@/types/reviewRouting";

/** Brand managers are mandatory; manually picked reviewers must belong to one of their teams. */
export function routingSelection(groups: ManagerReviewGroup[], selected: string[], locked: string[] = [], preserveExisting = false): string[] {
  if (preserveExisting) return [...new Set([...locked, ...selected])];
  const managers = groups.map((group) => group.manager.id);
  const eligible = new Set(groups.flatMap((group) => group.reviewers.map((person) => person.id)));
  return [...new Set([...managers, ...selected.filter((id) => eligible.has(id))])];
}
