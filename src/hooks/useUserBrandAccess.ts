import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { managerTeamService } from "@/services/managerTeamService";

export function useUserBrandAccess(userId: string) {
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["userBrands", userId], queryFn: () => managerTeamService.brands(userId), staleTime: 0 });
  const [selected, setSelected] = useState<string[]>([]);
  useEffect(() => { setSelected(query.data?.brand_codes ?? []); }, [userId, query.data]);
  const changed = [...selected].sort().join(",") !== [...(query.data?.brand_codes ?? [])].sort().join(",");
  const save = useMutation({
    mutationFn: () => managerTeamService.saveBrands(userId, selected),
    onSuccess: (data) => {
      client.setQueryData(["userBrands", userId], data);
      for (const key of ["reviewer-teams", "userBrands", "users", "submission-options", "brand-review-routing", "submissions", "review-queue"]) {
        void client.invalidateQueries({ queryKey: [key] });
      }
      toast.success(data.kind === "MANAGER" ? "Manager brands saved. Their reviewers inherit this access." : "Brand access saved.");
    },
    onError: (error: Error) => toast.error(error.message),
  });
  const toggle = (code: string) => setSelected((current) => current.includes(code) ? current.filter((value) => value !== code) : [...current, code]);
  return { query, selected, setSelected, changed, save, toggle };
}
