import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import type { EditOperation } from "./suggestionOperations";

/** One decoration pair for each actual editing operation, never one pair per word. */
export function operationDecorations(before: ProseMirrorNode, after: ProseMirrorNode, edits: EditOperation[]) {
  const decorations: Decoration[] = [];
  for (const item of edits) {
    const removed = before.textBetween(item.originalFrom, item.originalTo, "\n\n");
    if (removed) decorations.push(Decoration.widget(item.from, () => {
      const node = document.createElement("del");
      node.textContent = removed;
      node.className = "bg-rose-100 text-rose-900 line-through decoration-2";
      node.contentEditable = "false";
      node.setAttribute("aria-label", "Suggested deletion");
      return node;
    }, { side: -1, key: "remove-" + item.id + "-" + removed }));
    if (item.to > item.from) decorations.push(Decoration.inline(item.from, item.to, {
      class: "bg-emerald-100 text-emerald-950 underline decoration-2", "aria-label": "Suggested insertion",
    }));
  }
  return DecorationSet.create(after, decorations);
}
