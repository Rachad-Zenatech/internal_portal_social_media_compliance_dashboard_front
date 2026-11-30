import { useQuery } from "@tanstack/react-query";
import { submissionService } from "@/services/submissionService";
import type { Submission } from "@/types/submission";

/** Refresh review permissions without replacing the creator's unsaved form fields. */
export function useSubmissionReviewState(snapshot: Submission | null) {
  const { data } = useQuery({
    queryKey: ["submission", snapshot?.id],
    queryFn: () => submissionService.get(snapshot!.id),
    initialData: snapshot ?? undefined,
    enabled: Boolean(snapshot && ["IN_REVIEW", "CHANGES_REQUESTED"].includes(snapshot.status)),
    staleTime: 0,
    refetchOnWindowFocus: "always",
    refetchInterval: (query) =>
      query.state.data?.status === "IN_REVIEW" ? 2_000 : query.state.data?.status === "CHANGES_REQUESTED" ? 10_000 : false,
  });
  return data ?? snapshot;
}
