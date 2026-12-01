import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { DOMSerializer, type Node as ProseMirrorNode } from "@tiptap/pm/model";
import type { EditOperation } from "./suggestionOperations";

/** Blank paragraphs retain their spacing without looking like deleted dashes. */
function strikeVisibleText(root: HTMLElement) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), nodes: Text[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) nodes.push(node as Text);
  for (const node of nodes) {
    if (!node.data.trim()) continue;
    const span = document.createElement("span");
    span.className = "line-through decoration-2";
    node.replaceWith(span); span.append(node);
  }
}

/** One decoration pair for each actual editing operation, never one pair per word. */
export function operationDecorations(before: ProseMirrorNode, after: ProseMirrorNode, edits: EditOperation[]) {
  const decorations: Decoration[] = [];
  for (const item of edits) {
    const removed = before.slice(item.originalFrom, item.originalTo).content;
    const block = removed.firstChild?.isBlock ?? false;
    const at = after.resolve(item.from);
    const position = block && at.depth ? at.before(1) : item.from;
    if (removed.size) decorations.push(Decoration.widget(position, () => {
      const node = document.createElement(block ? "div" : "span");
      node.append(DOMSerializer.fromSchema(before.type.schema).serializeFragment(removed));
      node.className = "bg-rose-100 text-rose-900";
      strikeVisibleText(node);
      node.contentEditable = "false";
      node.setAttribute("aria-label", "Suggested deletion");
      return node;
    }, { side: -1, key: "remove-" + item.id + "-" + JSON.stringify(removed.toJSON()) }));
    if (item.to > item.from) decorations.push(Decoration.inline(item.from, item.to, {
      class: "bg-emerald-100 text-emerald-950 underline decoration-2", "aria-label": "Suggested insertion",
    }));
  }
  return DecorationSet.create(after, decorations);
}
