import { apiClient } from "@/services/apiClient";
import type { ManagerTeamsData, TeamMove, UserBrandAccess } from "@/types/managerTeams";

export const managerTeamService = {
  list: () => apiClient.get<ManagerTeamsData>("/api/configuration/reviewer-teams"),
  move: (move: TeamMove) => apiClient.put(`/api/configuration/reviewer-teams/${move.reviewer.id}`, {
    manager_id: move.manager?.id ?? null,
    expected_manager_id: move.reviewer.manager_id,
  }),
  brands: (id: string) => apiClient.get<UserBrandAccess>(`/api/configuration/users/${id}/brands`),
  saveBrands: (id: string, brand_codes: string[]) => apiClient.put<UserBrandAccess>(`/api/configuration/users/${id}/brands`, { brand_codes }),
};
