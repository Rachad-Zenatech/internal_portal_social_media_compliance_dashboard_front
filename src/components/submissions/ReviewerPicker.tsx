import { Field } from "@/components/submissions/FormFields";
import ManagerReviewSection from "@/components/submissions/ManagerReviewSection";
import type { ManagerReviewGroup } from "@/types/reviewRouting";

export default function ReviewerPicker({ groups, selected, locked, onChange, status, brandCount, error }: {
  groups: ManagerReviewGroup[]; selected: string[]; locked: string[];
  onChange: (ids: string[]) => void;
  status: { isLoading: boolean; isError: boolean };
  brandCount: number; error: string | false;
}) {
  const managers = groups.map((group) => group.manager.id);
  const chooseTeam = (group: ManagerReviewGroup, ids: string[]) => {
    const team = new Set(group.reviewers.map((person) => person.id));
    onChange([...new Set([...managers, ...locked, ...selected.filter((id) => !team.has(id)), ...ids])]);
  };
  return (
    <Field label="Send for review" required error={error}>
      {!brandCount ? <p className="text-sm text-muted-foreground">Choose a brand to see its Content Manager and reviewers.</p>
        : status.isLoading ? <p className="text-sm text-muted-foreground">Loading the brand's review team?</p>
        : status.isError ? <p role="alert" className="text-sm text-destructive">Could not load this brand's review team. Try again before sending.</p>
        : !groups.length ? <p role="alert" className="text-sm text-destructive">No active Content Manager is assigned to this brand. Assign one before sending for review.</p>
        : groups.map((group) => <ManagerReviewSection key={group.manager.id} group={group} selected={selected} locked={locked} onChange={(ids) => chooseTeam(group, ids)} />)}
      <p className="text-xs text-muted-foreground">The brand's Content Manager is selected automatically. Additional reviewers can be chosen only from their team.</p>
    </Field>
  );
}
