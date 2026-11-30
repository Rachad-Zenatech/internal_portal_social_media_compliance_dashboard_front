import type { ReviewerOption } from "@/types/submission";

export interface ManagerReviewGroup {
  manager: ReviewerOption;
  reviewers: ReviewerOption[];
}

export interface BrandReviewRouting {
  groups: ManagerReviewGroup[];
}
