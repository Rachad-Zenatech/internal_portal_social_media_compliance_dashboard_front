/** Clear selected comment feedback when clicking outside its card and image marker. */
export function watchCommentOutside(activeId: string, onOutside: () => void): () => void {
  const outside = (event: PointerEvent) => {
    if (!(event.target instanceof Node)) return;
    const card = document.getElementById(`comment-${activeId}`);
    if (card?.contains(event.target)) return;
    const marker = event.target instanceof Element
      ? event.target.closest<HTMLElement>("[data-review-comment-id]") : null;
    if (marker?.dataset.reviewCommentId === activeId) return;
    onOutside();
  };
  document.addEventListener("pointerdown", outside, true);
  return () => document.removeEventListener("pointerdown", outside, true);
}
