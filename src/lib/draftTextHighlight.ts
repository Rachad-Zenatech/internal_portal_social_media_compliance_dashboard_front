import { holdTextHighlight } from "@/lib/selectedTextHighlight";

function rangeAtOffsets(root: HTMLElement, start: number, end: number): Range | null {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let offset = 0;
  let started = false;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const length = node.textContent?.length ?? 0;
    if (!started && start < offset + length) {
      range.setStart(node, start - offset);
      started = true;
    }
    if (started && end <= offset + length) {
      range.setEnd(node, end - offset);
      return range;
    }
    offset += length;
  }
  return null;
}

/** Keep the exact selected occurrence visible while the comment field has focus. */
export function holdDraftTextHighlight(root: HTMLElement, selected: Range): () => void {
  const prefix = selected.cloneRange();
  prefix.selectNodeContents(root);
  prefix.setEnd(selected.startContainer, selected.startOffset);
  const start = prefix.toString().length;
  const text = selected.toString();
  let clear: (() => void) | undefined;
  let frame = 0;
  const paint = () => {
    clear?.();
    clear = undefined;
    if (root.textContent?.slice(start, start + text.length) !== text) return;
    const range = rangeAtOffsets(root, start, start + text.length);
    if (range) clear = holdTextHighlight(range, { name: "draft-caption-comment", scroll: false });
  };
  const observer = new MutationObserver(() => {
    window.cancelAnimationFrame(frame);
    frame = window.requestAnimationFrame(paint);
  });
  paint();
  observer.observe(root, { childList: true, characterData: true, subtree: true });
  return () => {
    observer.disconnect();
    window.cancelAnimationFrame(frame);
    clear?.();
  };
}
