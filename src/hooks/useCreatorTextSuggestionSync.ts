import { useEffect, useRef } from "react";
import type { TextSuggestionState } from "@/types/textSuggestion";
export function useCreatorTextSuggestionSync(id: string | null, apply: (data: TextSuggestionState) => void) {
  const latest = useRef(apply);
  latest.current = apply;
  useEffect(() => {
    const listener = (event: Event) => {
      const detail = (event as CustomEvent<{ id: string; accepted: boolean; data: TextSuggestionState }>).detail;
      if (detail?.id === id && detail.accepted) latest.current(detail.data);
    };
    window.addEventListener("post-text-suggestion-resolved", listener);
    return () => window.removeEventListener("post-text-suggestion-resolved", listener);
  }, [id]);
}
