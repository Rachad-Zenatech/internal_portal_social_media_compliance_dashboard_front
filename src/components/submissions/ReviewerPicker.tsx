import { Users } from "lucide-react";

import { Field, MultiSelect } from "@/components/submissions/FormFields";
import type { ReviewerOption } from "@/types/submission";

/**
 * Who a post goes to: the reviewers who can approve it and, in their own box, suggesting reviewers (who can comment and
 * suggest edits). A post sent back for changes keeps the people who asked for them (`locked`): more can be added.
 */
export default function ReviewerPicker({
  approvers,
  suggesters,
  locked,
  pickedApprovers,
  pickedSuggesters,
  onChange,
  status,
  brandCount,
  invalid,
  error,
}: {
  approvers: ReviewerOption[];
  suggesters: ReviewerOption[];
  /** Already on the post, and staying on it. */
  locked: string[];
  pickedApprovers: string[];
  pickedSuggesters: string[];
  /** The whole list of people picked (locked ones included). */
  onChange: (ids: string[]) => void;
  status: { isSuccess: boolean; isLoading: boolean; isError: boolean };
  brandCount: number;
  invalid: boolean;
  error: string | false;
}) {
  const reviewers = [...new Map([...approvers, ...suggesters].map((r) => [r.id, r])).values()];
  const options = reviewers.filter((r) => !locked.includes(r.id)).map((r) => r.id);
  const value = [...new Set([...pickedApprovers, ...pickedSuggesters])].filter((id) => !locked.includes(id));
  const nobody = status.isSuccess && reviewers.length === 0;
  const lockedNames = locked.map((id) => reviewers.find((r) => r.id === id)?.name ?? "Reviewer").join(", ");
  return (
    <Field label="Send for feedback" required={locked.length === 0} error={error}>
      {lockedNames && <p className="text-xs text-muted-foreground">Already reviewing: {lockedNames}</p>}
      {nobody ? <p className="text-sm text-muted-foreground">No reviewers available{brandCount ? " for this brand" : ""}.</p> : (
        <MultiSelect<string>
          options={options} value={value}
          onChange={(ids) => onChange([...new Set([...locked, ...ids])])}
          placeholder={status.isLoading ? "Loading reviewers..." : status.isError ? "Could not load reviewers" : "Pick reviewers"}
          getLabel={(id) => reviewers.find((r) => r.id === id)?.name ?? "Reviewer"}
          getSearchText={(id) => reviewers.find((r) => r.id === id)?.email ?? ""}
          renderIcon={() => <Users className="size-3.5 text-muted-foreground" />}
          invalid={invalid} searchable selectAll
        />
      )}
      <p className="text-xs text-muted-foreground">Selected reviewers can read this post and leave suggestions until the feedback deadline. You decide which suggestions to use.</p>
    </Field>
  );
}
