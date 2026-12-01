import { sanitizeCaptionHtml } from "./sanitizeHtml";
import type { TextSuggestion } from "@/types/textSuggestion";
import { visibleSuggestions, suggestionsOverlap } from "./suggestionAlternatives";

type Anchor = { node: Comment; offset: number };
const escapeId = (id: string) => id.replace(/[^a-zA-Z0-9-]/g, "");
const removedStyle = "cursor-pointer bg-rose-100 text-rose-900 line-through decoration-2";
const addedStyle = "cursor-pointer bg-emerald-100 text-emerald-950 underline decoration-2";
const activeStyle = " outline outline-2 outline-blue-500";

/** Inert markers survive sanitizing links and keep exact HTML anchors, including empty paragraphs. */
function anchoredDocument(html: string, items: TextSuggestion[]) {
  const root = document.createElement("div");
  const prefix = "SUGGESTION" + crypto.randomUUID().replaceAll("-", "");
  const offsets = [...new Set(items.flatMap(item => [item.start, item.end]))].toSorted((a, b) => a - b);
  const points = Array.from(html);
  for (const offset of offsets.toReversed()) points.splice(offset, 0, prefix + offset + "END");
  root.innerHTML = sanitizeCaptionHtml(points.join(""));
  const expression = new RegExp(prefix + "(\\d+)END", "g");
  const anchors = new Map<number, Anchor>();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) nodes.push(node as Text);
  let offset = 0;
  for (const node of nodes) {
    const value = node.data, fragment = document.createDocumentFragment();
    let previous = 0;
    for (const match of value.matchAll(expression)) {
      const text = value.slice(previous, match.index);
      fragment.append(document.createTextNode(text)); offset += text.length;
      const anchor = document.createComment("suggestion-anchor");
      fragment.append(anchor); anchors.set(Number(match[1]), { node: anchor, offset });
      previous = match.index + match[0].length;
    }
    const rest = value.slice(previous);
    fragment.append(document.createTextNode(rest)); offset += rest.length;
    node.replaceWith(fragment);
  }
  return { root, anchors };
}

function decorate(node: HTMLElement, items: TextSuggestion[], selected: string | null, style: string) {
  const active = items.find(item => item.id === selected);
  node.className = style + (active ? activeStyle : "");
  node.dataset.suggestionId = escapeId((active ?? items[0]).id);
  node.dataset.suggestionIds = items.map(item => escapeId(item.id)).join(" ");
  node.setAttribute("role", "button"); node.tabIndex = 0;
}

/** Strike each original text run once; wrapping text nodes keeps paragraphs, links and lists intact. */
function markRemovals(root: HTMLElement, anchors: Map<number, Anchor>, items: TextSuggestion[], selected: string | null) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), nodes: Text[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) nodes.push(node as Text);
  let offset = 0;
  for (const node of nodes) {
    const start = offset, end = start + node.length;
    offset = end;
    if (!node.length) continue;
    const boundaries = [...new Set([start, end, ...[...anchors.values()].map(anchor => anchor.offset).filter(at => start < at && at < end)])].toSorted((a, b) => a - b);
    const fragment = document.createDocumentFragment();
    for (let index = 0; index < boundaries.length - 1; index++) {
      const from = boundaries[index], to = boundaries[index + 1];
      const covering = items.filter(item => item.start !== item.end && anchors.get(item.start)!.offset <= from && anchors.get(item.end)!.offset >= to);
      const text = document.createTextNode(node.data.slice(from - start, to - start));
      if (!covering.length || !text.data.trim()) { fragment.append(text); continue; }
      const span = document.createElement("span");
      decorate(span, covering, selected, removedStyle); span.append(text); fragment.append(span);
    }
    node.replaceWith(fragment);
  }
}

/** All overlapping alternatives remain separate proposals, never silently replace each other. */
export function suggestionMarkup(html: string, items: TextSuggestion[], selected: string | null, _shown: string | null = selected) {
  const pending = visibleSuggestions(items, selected);
  if (!pending.length) return sanitizeCaptionHtml(html);
  const { root, anchors } = anchoredDocument(html, pending);
  const valid = pending.filter(item => anchors.has(item.start) && anchors.has(item.end));
  markRemovals(root, anchors, valid, selected);
  for (const item of valid.toReversed()) {
    if (!item.after_html) continue;
    const fragment = document.createElement("div");
    fragment.innerHTML = sanitizeCaptionHtml(item.after_html);
    const block = !!fragment.querySelector("p,div,h2,h3,ul,ol,blockquote");
    const insertion = document.createElement(block ? "div" : "span");
    decorate(insertion, [item], selected, addedStyle);
    insertion.setAttribute("aria-label", "Suggested insertion by " + item.author_name);
    insertion.title = "Suggested by " + item.author_name;
    if (!block && valid.some(other => other.id !== item.id && suggestionsOverlap(item, other))) insertion.className += " mx-1 rounded-sm ring-1 ring-emerald-200";
    insertion.append(...fragment.childNodes);
    let anchor: Node = anchors.get(item.end)!.node;
    if (block) {
      while (anchor.parentNode && anchor.parentNode !== root) anchor = anchor.parentNode;
      anchor.parentNode!.insertBefore(insertion, anchor.nextSibling);
    } else anchor.parentNode!.insertBefore(insertion, anchor.nextSibling);
  }
  for (const anchor of anchors.values()) anchor.node.remove();
  return root.innerHTML;
}
