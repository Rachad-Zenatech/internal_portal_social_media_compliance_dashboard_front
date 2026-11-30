import { sanitizeCaptionHtml } from "./sanitizeHtml";
import type { TextSuggestion } from "@/types/textSuggestion";

import { visibleSuggestions } from "./suggestionAlternatives";
const escapeId = (id: string) => id.replace(/[^a-zA-Z0-9-]/g, "");
function redline(item: TextSuggestion, selected: string | null) {
  const id = escapeId(item.id);
  const active = selected === item.id ? " outline outline-2 outline-blue-500" : "";
  const tag = item.formatting ? "div" : "span";
  const wrap = (html: string, style: string) => html
    ? `<${tag} data-suggestion-id="${id}" role="button" tabindex="0" class="cursor-pointer ${style}${active}">${html}</${tag}>` : "";
  return wrap(sanitizeCaptionHtml(item.before_html), "bg-rose-100 text-rose-900 line-through decoration-2")
    + wrap(sanitizeCaptionHtml(item.after_html), "bg-emerald-100 text-emerald-950 underline decoration-2");
}
/** Render one alternative per overlapping passage; selecting its comment switches the redline. */
export function suggestionMarkup(html: string, items: TextSuggestion[], selected: string | null, shown: string | null = selected) {
  // Place inert text markers using server offsets, then sanitize the complete document.
  // Sanitizing first can change link attributes and invalidate later offsets.
  const points = Array.from(html);
  const markers: { token: string; content: string }[] = [];
  for (const item of visibleSuggestions(items, shown).toReversed()) {
    const token = "SUGGESTION" + crypto.randomUUID().replaceAll("-", "") + "END";
    markers.push({ token, content: redline(item, selected) });
    points.splice(item.start, item.end - item.start, token);
  }
  let safe = sanitizeCaptionHtml(points.join(""));
  for (const marker of markers) safe = safe.replace(marker.token, () => marker.content);
  return safe;
}
