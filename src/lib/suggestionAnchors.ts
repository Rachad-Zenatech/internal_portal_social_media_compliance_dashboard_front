import { DOMParser as ProseMirrorDOMParser, type Node as ProseMirrorNode } from "@tiptap/pm/model";
import type { TextSuggestion } from "@/types/textSuggestion";
import { sanitizeCaptionHtml } from "./sanitizeHtml";

/** Map server HTML offsets through the editor's own parser, including empty blocks and hard breaks. */
export function suggestionAnchors(html: string, items: TextSuggestion[], doc: ProseMirrorNode) {
  const offsets = [...new Set(items.flatMap(item => [item.start, item.end]))].toSorted((a, b) => a - b);
  const salt = "SUGGESTIONANCHOR" + crypto.randomUUID().replaceAll("-", "");
  const tokens = new Map(offsets.map((offset, index) => [salt + index + "END", offset]));
  const points = Array.from(html);
  for (const [token, offset] of [...tokens].toReversed()) points.splice(offset, 0, token);
  const container = document.createElement("div");
  container.innerHTML = sanitizeCaptionHtml(points.join(""));
  const expression = new RegExp(salt + "\\d+END", "g");
  const positions: { node: Node; offset: number; pos?: number; source: number }[] = [];
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const value = node.textContent ?? "";
    const matches = [...value.matchAll(expression)];
    if (!matches.length) continue;
    const clean = value.replace(expression, "");
    let removed = 0;
    for (const match of matches) {
      const offset = match.index - removed;
      positions.push({
        node: clean ? node : node.parentNode!,
        offset: clean ? offset : Array.prototype.indexOf.call(node.parentNode!.childNodes, node),
        source: tokens.get(match[0])!,
      });
      removed += match[0].length;
    }
    node.textContent = clean;
  }
  const parsed = ProseMirrorDOMParser.fromSchema(doc.type.schema).parse(container, {
    preserveWhitespace: "full", findPositions: positions,
  });
  // Do not attach a mark to unrelated text if parsing an older document changed its structure.
  if (!parsed.eq(doc)) return new Map<number, number>();
  return new Map(positions.filter(position => position.pos !== undefined).map(position => [position.source, position.pos!]));
}
