import type { TextSuggestion } from "@/types/textSuggestion";
export default function SuggestionDescription({ item }: { item: Pick<TextSuggestion, "formatting" | "before_text" | "after_text"> }) {
  if (item.formatting && item.before_text === item.after_text) return <p className="text-sm"><strong>Format:</strong> Update the selected text's formatting or layout.</p>;
  if (item.before_text && item.after_text) return <p className="whitespace-pre-wrap break-words text-sm"><strong>Replace:</strong> <em>&ldquo;{item.before_text}&rdquo;</em> with <em className="text-emerald-800 dark:text-emerald-300">&ldquo;{item.after_text}&rdquo;</em></p>;
  if (item.after_text) return <p className="whitespace-pre-wrap break-words text-sm"><strong>Add:</strong> <em className="text-emerald-800 dark:text-emerald-300">&ldquo;{item.after_text}&rdquo;</em></p>;
  return <p className="whitespace-pre-wrap break-words text-sm"><strong>Delete:</strong> <em>&ldquo;{item.before_text}&rdquo;</em></p>;
}
