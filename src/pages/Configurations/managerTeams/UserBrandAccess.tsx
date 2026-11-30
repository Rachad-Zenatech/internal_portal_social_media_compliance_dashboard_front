import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/AuthContext";
import { useUserBrandAccess } from "@/hooks/useUserBrandAccess";
import type { UserBrandAccess as Access } from "@/types/managerTeams";

function accessDescription(data: Access) {
  if (data.kind === "ADMIN") return "Super Admins have access to every brand.";
  if (data.kind === "REVIEWER" && data.manager_id && !data.manager_name) return "The assigned manager is unavailable. No brands are inherited until an active manager is assigned.";
  if (data.kind === "REVIEWER") return data.manager_id
    ? `Inherited from ${data.manager_name ?? "their manager"}. Brand changes are managed through their team.`
    : "Manager not assigned. This reviewer has no inherited brand access. Assign a manager under Manager teams.";
  if (data.kind === "MANAGER") return "Select the brands this manager looks after. Their reviewers inherit these brands. No selection means no brand access.";
  return "Creators have independent brand access. No selection means all brands.";
}

function BrandChoices({ state, editable }: { state: ReturnType<typeof useUserBrandAccess>; editable: boolean }) {
  const brands = state.query.data?.brands ?? [];
  const codes = editable ? state.selected : state.query.data?.brand_codes ?? [];
  return (
    <div className="flex flex-wrap gap-2" aria-label={editable ? "Select brands" : "Inherited brands"}>
      {brands.map((brand) => <button key={brand.code} type="button" aria-pressed={codes.includes(brand.code)}
        disabled={!editable || state.save.isPending} onClick={() => state.toggle(brand.code)}
        className="rounded-full border px-3 py-1.5 text-xs font-medium aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-primary disabled:cursor-default">
        {brand.name}
      </button>)}
      {!brands.length && <p className="text-sm text-muted-foreground">No active brands are configured.</p>}
    </div>
  );
}

export default function UserBrandAccess({ userId }: { userId: string }) {
  const { user, hasRole, hasPermission } = useAuth();
  const state = useUserBrandAccess(userId);
  const data = state.query.data;
  if (state.query.isLoading) return <p role="status" className="p-4 text-sm text-muted-foreground">Loading brand access…</p>;
  if (state.query.isError || !data) return <div role="alert" className="p-4 text-sm">Couldn’t load brand access. <Button variant="link" onClick={() => state.query.refetch()}>Retry</Button></div>;
  const superAdmin = user?.is_super_admin || hasRole("SUPER_ADMIN");
  const editable = data.kind === "CREATOR" ? hasPermission("CONFIG_USER_ROLE_ASSIGNMENT_UPDATE") : data.kind === "MANAGER" && Boolean(superAdmin);
  const description = accessDescription(data);
  const allBrands = data.kind === "CREATOR" ? state.selected.length === 0 : data.all_brands;
  return (
    <section className="space-y-3 rounded-xl border bg-card p-4" aria-label="Brand access">
      <div><h3 className="text-sm font-semibold">{data.kind === "REVIEWER" ? "Inherited brand access" : "Brand access"}</h3><p className="mt-1 text-xs text-muted-foreground">{description}</p></div>
      {allBrands && <p className="text-sm font-medium">All brands</p>}
      {data.kind !== "ADMIN" && <BrandChoices state={state} editable={editable} />}
      {editable && <div className="flex flex-wrap justify-end gap-2">
        {data.kind === "CREATOR" && <Button variant="outline" size="sm" disabled={state.save.isPending} onClick={() => state.setSelected([])}>All brands</Button>}
        <Button size="sm" disabled={!state.changed || state.save.isPending} onClick={() => state.save.mutate()}>{state.save.isPending ? "Saving…" : "Save brands"}</Button>
      </div>}
    </section>
  );
}
