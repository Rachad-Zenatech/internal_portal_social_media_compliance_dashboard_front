import { CheckCircle2, Users } from "lucide-react";
import { MultiSelect } from "@/components/submissions/FormFields";
import type { ManagerReviewGroup } from "@/types/reviewRouting";

export default function ManagerReviewSection({ group, selected, locked, onChange }: {
  group: ManagerReviewGroup; selected: string[]; locked: string[]; onChange: (ids: string[]) => void;
}) {
  const candidates = group.reviewers.filter((person) => !locked.includes(person.id));
  const ids = candidates.map((person) => person.id);
  const value = selected.filter((id) => ids.includes(id));
  const lockedNames = group.reviewers.filter((person) => locked.includes(person.id)).map((person) => person.name).join(", ");
  return (
    <section aria-label={`Review team for ${group.manager.name}`} className="space-y-3 rounded-xl border border-border bg-card p-3">
      <div className="flex items-start gap-2">
        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
        <div><p className="text-xs text-muted-foreground">Content Manager ? Automatically included</p><p className="text-sm font-semibold">{group.manager.name}</p><p className="text-xs text-muted-foreground">{group.manager.email}</p></div>
      </div>
      {lockedNames && <p className="text-xs text-muted-foreground">Already reviewing: {lockedNames}</p>}
      <div className="space-y-1.5">
        <p className="text-xs font-medium">Reviewers under {group.manager.name} (optional)</p>
        {candidates.length ? <MultiSelect<string>
          options={ids} value={value} onChange={onChange} placeholder="Select reviewers"
          getLabel={(id) => candidates.find((person) => person.id === id)?.name ?? "Reviewer"}
          getSearchText={(id) => candidates.find((person) => person.id === id)?.email ?? ""}
          renderIcon={() => <Users className="size-3.5 text-muted-foreground" />} searchable selectAll
        /> : <p className="text-xs text-muted-foreground">No additional reviewers are assigned under this manager for the selected brand.</p>}
      </div>
    </section>
  );
}
