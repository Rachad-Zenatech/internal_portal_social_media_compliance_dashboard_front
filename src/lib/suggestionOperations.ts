import { Extension } from "@tiptap/core";
import { Plugin, PluginKey, type EditorState, type Transaction } from "@tiptap/pm/state";
import { Mapping } from "@tiptap/pm/transform";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import type { SuggestionGroup } from "@/types/textSuggestion";
import { operationDecorations } from "./suggestingDecorations";

export interface EditOperation { id: number; from: number; to: number; originalFrom: number; originalTo: number; }
interface Operations { base: ProseMirrorNode; mapping: Mapping; edits: EditOperation[]; nextId: number; }
export const operationKey = new PluginKey<Operations>("review-suggestion-operations");

/** A structural step can change both ends of the same existing suggestion. */
function mergeOperations(edits: EditOperation[]): EditOperation[] {
  const merged: EditOperation[] = [];
  for (const edit of edits.toSorted((a, b) => a.from - b.from || a.to - b.to)) {
    const previous = merged.at(-1);
    const overlaps = previous && edit.from <= previous.to && edit.originalFrom <= previous.originalTo
      && edit.originalTo >= previous.originalFrom;
    if (previous && (previous.id === edit.id || overlaps)) {
      previous.from = Math.min(previous.from, edit.from);
      previous.to = Math.max(previous.to, edit.to);
      previous.originalFrom = Math.min(previous.originalFrom, edit.originalFrom);
      previous.originalTo = Math.max(previous.originalTo, edit.originalTo);
    } else merged.push({ ...edit });
  }
  return merged;
}

function advance(transaction: Transaction, previous: Operations): Operations {
  if (!transaction.docChanged) return previous;
  const mapping = new Mapping(previous.mapping.maps.slice());
  let edits = previous.edits.map(item => ({ ...item }));
  let nextId = previous.nextId;
  for (const step of transaction.steps) {
    const map = step.getMap();
    const inverse = mapping.invert();
    const touched = new Set<number>();
    const additions: EditOperation[] = [];
    map.forEach((oldStart, oldEnd) => {
      const related = edits.filter(item => oldStart <= item.to && oldEnd >= item.from);
      related.forEach(item => touched.add(item.id));
      additions.push({
        id: related[0]?.id ?? nextId++,
        originalFrom: Math.min(inverse.map(oldStart, -1), ...related.map(item => item.originalFrom)),
        originalTo: Math.max(inverse.map(oldEnd, 1), ...related.map(item => item.originalTo)),
        from: Math.min(map.map(oldStart, -1), ...related.map(item => map.map(item.from, -1))),
        to: Math.max(map.map(oldEnd, 1), ...related.map(item => map.map(item.to, 1))),
      });
    });
    edits = mergeOperations([...edits.filter(item => !touched.has(item.id)).map(item => ({ ...item, from: map.map(item.from, -1), to: map.map(item.to, 1) })), ...additions]);
    mapping.appendMap(map);
  }
  edits = edits.filter(item => !previous.base.slice(item.originalFrom, item.originalTo).eq(transaction.doc.slice(item.from, item.to)));
  return { base: previous.base, mapping, edits: edits.toSorted((a, b) => a.from - b.from), nextId };
}

export function editorSuggestionGroups(state: EditorState): SuggestionGroup[] {
  const value = operationKey.getState(state);
  if (!value) return [];
  const offset = (doc: ProseMirrorNode, position: number) => Array.from(doc.textBetween(0, position, "", "")).length;
  return value.edits.map(item => ({
    before_start: offset(value.base, item.originalFrom), before_end: offset(value.base, item.originalTo),
    after_start: offset(state.doc, item.from), after_end: offset(state.doc, item.to),
    before_text: value.base.textBetween(item.originalFrom, item.originalTo, "\n\n"),
    after_text: state.doc.textBetween(item.from, item.to, "\n\n"),
  }));
}

export const SuggestionOperations = Extension.create({
  name: "suggestionOperations",
  addProseMirrorPlugins() {
    return [new Plugin({
      key: operationKey,
      state: { init: (_, state) => ({ base: state.doc, mapping: new Mapping(), edits: [], nextId: 1 }), apply: advance },
      props: { decorations: state => {
        const value = operationKey.getState(state)!;
        return operationDecorations(value.base, state.doc, value.edits);
      } },
    })];
  },
});
