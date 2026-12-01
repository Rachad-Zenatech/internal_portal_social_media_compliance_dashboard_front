import { suggestionAnchors } from "./suggestionAnchors";
import { Extension } from "@tiptap/core";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import type { TextSuggestion } from "@/types/textSuggestion";
import { operationKey } from "./suggestionOperations";
import { visibleSuggestions, suggestionsOverlap } from "./suggestionAlternatives";
import { sanitizeCaptionHtml } from "./sanitizeHtml";

interface Saved { html: string; items: TextSuggestion[]; selected: string | null; shown: string | null; onSelect: (id: string) => void; }
const empty: Saved = { html: "", items: [], selected: null, shown: null, onSelect: () => undefined };
export const savedSuggestionKey = new PluginKey<Saved>("saved-review-suggestions");
function blockFragment(html: string) {
  const container = document.createElement("div");
  container.innerHTML = sanitizeCaptionHtml(html);
  return !!container.querySelector("p,div,h2,h3,ul,ol,blockquote");
}
function widgetPosition(doc: ProseMirrorNode, from: number, to: number, item: TextSuggestion, source: string) {
  if (!blockFragment(item.after_html)) return Math.max(from, to);
  if (item.start === item.end && item.start === Array.from(source).length) return doc.content.size;
  const at = doc.resolve(item.start === item.end ? from : to);
  if (!at.depth) return at.pos;
  return item.start === item.end ? at.before(1) : at.after(1);
}
function decorations(state: EditorState) {
  const saved = savedSuggestionKey.getState(state) ?? empty;
  const operations = operationKey.getState(state);
  if (!operations) return DecorationSet.empty;
  const marks: Decoration[] = [];
  const items = visibleSuggestions(saved.items, saved.shown ?? saved.selected);
  const anchors = suggestionAnchors(saved.html, items, operations.base);
  for (const item of items) {
    const originalFrom = anchors.get(item.start), originalTo = anchors.get(item.end);
    if (originalFrom === undefined || originalTo === undefined) continue;
    const from = operations.mapping.map(originalFrom, 1), to = operations.mapping.map(originalTo, -1);
    const active = saved.selected === item.id ? " outline outline-2 outline-blue-500" : "";
    const attrs = { "data-suggestion-id": item.id, "aria-label": "Saved suggested deletion",
      class: "cursor-pointer bg-rose-100 text-rose-900 line-through decoration-2" + active };
    if (to > from) state.doc.nodesBetween(from, to, (node, pos) => {
      if (!node.isText) return;
      const start = Math.max(from, pos), end = Math.min(to, pos + node.nodeSize);
      if (node.text?.slice(start - pos, end - pos).trim()) marks.push(Decoration.inline(start, end, attrs));
    });
    if (item.after_html) marks.push(Decoration.widget(widgetPosition(state.doc, from, to, item, saved.html), () => {
      const node = document.createElement(blockFragment(item.after_html) ? "div" : "span");
      node.innerHTML = sanitizeCaptionHtml(item.after_html);
      node.contentEditable = "false";
      node.className = "cursor-pointer bg-emerald-100 text-emerald-950 underline decoration-2" + active;
      node.title = "Suggested by " + item.author_name;
      if (!blockFragment(item.after_html) && items.some(other => other.id !== item.id && suggestionsOverlap(item, other))) node.className += " mx-1 rounded-sm ring-1 ring-emerald-200";
      node.setAttribute("aria-label", "Saved suggested insertion");
      node.setAttribute("data-suggestion-id", item.id);
      node.setAttribute("role", "button"); node.tabIndex = 0;
      node.onclick = () => saved.onSelect(item.id);
      node.onkeydown = event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); saved.onSelect(item.id); } };
      return node;
    }, { side: 1, key: item.id + item.after_html + active }));
  }
  return DecorationSet.create(state.doc, marks);
}
export const SavedSuggestionDecorations = Extension.create({
  name: "savedSuggestionDecorations",
  addProseMirrorPlugins() {
    return [new Plugin({
      key: savedSuggestionKey,
      state: { init: () => empty, apply: (transaction, previous) => transaction.getMeta(savedSuggestionKey) ?? previous },
      props: { decorations },
    })];
  },
});
