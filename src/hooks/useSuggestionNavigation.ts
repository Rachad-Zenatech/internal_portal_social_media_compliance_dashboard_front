import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import type { SuggestionGroup } from "@/types/textSuggestion";
export interface SuggestionFocus { id: string; platform: string | null; }
export interface SuggestionDraft { before: string; after: string; groups: SuggestionGroup[]; formatting: boolean; platform: string | null; }
interface Navigation { shown: SuggestionFocus | null; focus: SuggestionFocus | null; draft: SuggestionDraft | null; }
const empty: Navigation = { shown: null, focus: null, draft: null };
const values = new Map<string, Navigation>();
const listeners = new Map<string, Set<() => void>>();
function update(id: string, fields: Partial<Navigation>) {
  values.set(id, { ...(values.get(id) ?? empty), ...fields });
  listeners.get(id)?.forEach(notify => notify());
}
export function focusSuggestion(submissionId: string, id: string, platform: string | null = null) {
  update(submissionId, { focus: { id, platform }, shown: { id, platform } });
  window.dispatchEvent(new CustomEvent("open-suggestion-comments", { detail: { submissionId } }));
}
export const clearSuggestionFocus = (id: string) => update(id, { focus: null });
export const setSuggestionDraft = (id: string, draft: SuggestionDraft | null) => update(id, { draft });
export function useSuggestionNavigation(id: string) {
  const subscribe = useCallback((notify: () => void) => {
    const group = listeners.get(id) ?? new Set<() => void>();
    group.add(notify); listeners.set(id, group);
    return () => { group.delete(notify); if (!group.size) listeners.delete(id); };
  }, [id]);
  return useSyncExternalStore(subscribe, useCallback(() => values.get(id) ?? empty, [id]), () => empty);
}
export function useOpenSuggestionComments(id: string, open: () => void) {
  const callback = useRef(open);
  callback.current = open;
  useEffect(() => {
    const listener = (event: Event) => {
      if ((event as CustomEvent).detail?.submissionId === id) callback.current();
    };
    window.addEventListener("open-suggestion-comments", listener);
    return () => window.removeEventListener("open-suggestion-comments", listener);
  }, [id]);
}


/** Keep selection while using its thread or dialog; clear it when clicking elsewhere. */
export function useDismissSuggestionHighlight(id: string) {
  const { focus } = useSuggestionNavigation(id);
  useEffect(() => {
    if (!focus) return;
    const outside = (event: Event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest("[data-suggestion-dialog], [data-suggestion-id]")) return;
      if (target.closest("[data-suggestion-card]")?.getAttribute("data-suggestion-card") === focus.id) return;
      clearSuggestionFocus(id);
    };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("click", outside, true);
    return () => { document.removeEventListener("pointerdown", outside, true); document.removeEventListener("click", outside, true); };
  }, [id, focus]);
}
