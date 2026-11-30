import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { submissionService } from "@/services/submissionService";
import { routingSelection } from "@/lib/brandReviewRouting";

export function useBrandReviewRouting(brands: string[], selected: string[], locked: string[], preserveExisting = false) {
  const query = useQuery({
    queryKey: ["brand-review-routing", [...brands].sort()],
    queryFn: () => submissionService.reviewRouting(brands),
    enabled: brands.length > 0,
    staleTime: 30_000,
    refetchOnWindowFocus: "always",
  });
  const groups = useMemo(() => query.data?.groups ?? [], [query.data]);
  const pickedReviewers = useMemo(() => routingSelection(groups, selected, locked, preserveExisting), [groups, selected, locked, preserveExisting]);
  return { query, groups, pickedReviewers };
}
