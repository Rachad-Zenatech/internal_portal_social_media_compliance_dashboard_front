import { useSearchParams } from "react-router-dom";
import { useAuth } from "@/lib/AuthContext";
import UserRoleAssignment from "./UserRoleAssignment";
import ManagerTeams from "./managerTeams/ManagerTeams";

export default function RoleAssignmentPage() {
  const { user, hasRole } = useAuth();
  const [params, setParams] = useSearchParams();
  const isSuperAdmin = Boolean(user?.is_super_admin || hasRole("SUPER_ADMIN"));
  const teams = isSuperAdmin && (params.get("tab") === "teams" || (!params.get("tab") && !params.get("userId")));
  const selectTab = (tab: string) => setParams((current) => { const next = new URLSearchParams(current); next.set("tab", tab); return next; });
  if (!isSuperAdmin) return <UserRoleAssignment />;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Role assignment views">
        <button role="tab" aria-selected={teams} onClick={() => selectTab("teams")} className="rounded-lg border px-4 py-2 text-sm font-medium aria-selected:bg-primary aria-selected:text-primary-foreground">Manager teams</button>
        <button role="tab" aria-selected={!teams} onClick={() => selectTab("access")} className="rounded-lg border px-4 py-2 text-sm font-medium aria-selected:bg-primary aria-selected:text-primary-foreground">Roles & access</button>
      </div>
      {teams ? <ManagerTeams /> : <UserRoleAssignment />}
    </div>
  );
}
