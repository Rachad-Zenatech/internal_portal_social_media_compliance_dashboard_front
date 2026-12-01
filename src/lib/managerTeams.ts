import type { ManagerTeamsData, TeamMove } from "@/types/managerTeams";

/** A no-op or an invalid drop must never open a confirmation or send a request. */
export function planTeamMove(data: ManagerTeamsData, reviewerId: string, managerId: string | null): TeamMove | null {
  const reviewer = data.reviewers.find((person) => person.id === reviewerId);
  const manager = data.managers.find((person) => person.id === managerId) ?? null;
  if (!reviewer || (managerId && !manager) || reviewer.manager_id === managerId) return null;
  const next = manager?.brand_codes ?? [];
  return {
    reviewer, manager,
    fromName: data.managers.find((person) => person.id === reviewer.manager_id)?.name ?? "Unassigned reviewers",
    addedBrands: data.brands.filter((brand) => next.includes(brand.code) && !reviewer.brand_codes.includes(brand.code)),
    removedBrands: data.brands.filter((brand) => reviewer.brand_codes.includes(brand.code) && !next.includes(brand.code)),
  };
}
