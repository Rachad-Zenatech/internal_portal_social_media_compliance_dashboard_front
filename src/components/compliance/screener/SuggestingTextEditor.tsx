import { suggestionDocumentClass } from "@/lib/suggestionDocumentStyles";
import { useEffect } from "react";
import { Mark, mergeAttributes } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Button } from "@/components/ui/button";
import { safeHref, sanitizeCaptionHtml } from "@/lib/sanitizeHtml";
import { SuggestionOperations, editorSuggestionGroups } from "@/lib/suggestionOperations";
import { SavedSuggestionDecorations, savedSuggestionKey } from "@/lib/savedSuggestionDecorations";
import type { TextSuggestion, SuggestionGroup } from "@/types/textSuggestion";
import type { ReviewTextValue } from "@/lib/reviewText";

const Link = Mark.create({
  name: "suggestionLink",
  addAttributes: () => ({ href: { default: null, parseHTML: element => safeHref(element.getAttribute("href") ?? "") } }),
  parseHTML: () => [{ tag: "a[href]" }],
  renderHTML: ({ HTMLAttributes }) => ["a", mergeAttributes(HTMLAttributes, { rel: "noopener noreferrer", target: "_blank" }), 0],
});
const Underline = Mark.create({ name: "suggestionUnderline", parseHTML: () => [{ tag: "u" }], renderHTML: () => ["u", 0] });

export default function SuggestingTextEditor({ value, onChange, disabled, onSave, saveDisabled = true, saving = false, saved = [], baseHtml = "", selected = null, shown = null, onSelect = () => undefined }: { onSave?: () => void; saveDisabled?: boolean; saving?: boolean; saved?: TextSuggestion[]; baseHtml?: string; selected?: string | null; shown?: string | null; onSelect?: (id: string) => void; value: ReviewTextValue; onChange: (value: ReviewTextValue & { groups: SuggestionGroup[] }) => void; disabled: boolean }) {
  const editor = useEditor({
    extensions: [StarterKit.configure({ heading: { levels: [2, 3] } }), Link, Underline, SuggestionOperations, SavedSuggestionDecorations],
    content: sanitizeCaptionHtml(value.html ?? plainHtml(value.text)),
    parseOptions: { preserveWhitespace: "full" },
    editable: !disabled,
    onUpdate: ({ editor: current }) => onChange({ text: current.getText({ blockSeparator: "\n\n" }), html: sanitizeCaptionHtml(current.getHTML()), groups: editorSuggestionGroups(current.state) }),
    editorProps: { attributes: { role: "textbox", "aria-label": "Suggest changes to text", "aria-multiline": "true",
      class: "min-h-64 px-4 py-5 outline-none sm:px-5 [&_br+br.ProseMirror-trailingBreak]:hidden " + suggestionDocumentClass } },
  });
  useEffect(() => { editor?.setEditable(!disabled, false); }, [editor, disabled]);
  useEffect(() => {
    if (editor) editor.view.dispatch(editor.state.tr.setMeta(savedSuggestionKey, { html: baseHtml, items: saved, selected, shown, onSelect }));
  }, [editor, baseHtml, saved, selected, shown, onSelect]);
  const link = () => {
    const input = window.prompt("Link address (https:// or mailto:). Leave empty to remove.");
    if (input == null) return;
    if (!input.trim()) { editor?.chain().focus().unsetMark("suggestionLink").run(); return; }
    const href = safeHref(input);
    if (href) editor?.chain().focus().setMark("suggestionLink", { href }).run();
  };
  return <div className="-mx-4 overflow-hidden border-y bg-background sm:-mx-5">
    <div role="toolbar" onMouseDown={event => event.preventDefault()} aria-label="Suggestion formatting" className="flex flex-wrap items-center gap-1 border-b bg-muted/30 p-2">
      <Button size="sm" variant="ghost" disabled={disabled} aria-label="Bold" onClick={() => editor?.chain().focus().toggleBold().run()}><strong>B</strong></Button>
      <Button size="sm" variant="ghost" disabled={disabled} aria-label="Italic" onClick={() => editor?.chain().focus().toggleItalic().run()}><em>I</em></Button>
      <Button size="sm" variant="ghost" disabled={disabled} aria-label="Underline" onClick={() => editor?.chain().focus().toggleMark("suggestionUnderline").run()}><u>U</u></Button>
      <Button size="sm" variant="ghost" disabled={disabled} onClick={link}>Link</Button>
      <Button size="sm" variant="ghost" disabled={disabled} onClick={() => editor?.chain().focus().toggleBulletList().run()}>Bullets</Button>
      <span className="ml-auto rounded-full bg-emerald-100 px-3 py-1 text-xs font-medium text-emerald-900">Suggesting</span>
      {onSave && <Button type="button" size="sm" disabled={saveDisabled} onClick={onSave}>{saving ? "Saving..." : "Save suggestion"}</Button>}
    </div>
    <p className="border-b px-4 py-2 text-xs text-muted-foreground sm:px-5">Save after each completed suggestion to add it to Comments. Then click Edit text to make another.</p>
    <div className={disabled ? "opacity-70" : ""}><EditorContent editor={editor} /></div>
  </div>;
}

function plainHtml(text: string) {
  return "<p>" + text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("\n", "<br>") + "</p>";
}
