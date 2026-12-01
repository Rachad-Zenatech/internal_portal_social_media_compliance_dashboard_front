import type { GlanceTile } from "@/components/submissions/ReviewGlance";

export const SENTIMENT_TILE: Record<string, { label: string; tone: GlanceTile["tone"] }> = {
  NO_CONCERNS: { label: "No concerns", tone: "ok" },
  REVIEW_SUGGESTED: { label: "Review suggested", tone: "warn" },
  SIGNIFICANT_CONCERNS: { label: "Concerns", tone: "bad" },
  INSUFFICIENT_INFORMATION: { label: "Not enough to judge", tone: "muted" },
};
