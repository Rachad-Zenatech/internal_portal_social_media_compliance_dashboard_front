import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { textSuggestionService as service } from "@/services/textSuggestionService";
import { format } from "@/lib/userDates";
import type { SuggestionReply } from "@/types/textSuggestion";

export default function TextSuggestionThread({ submissionId, suggestionId, replies, canReply }: {
  submissionId: string; suggestionId: string; replies: SuggestionReply[]; canReply: boolean;
}) {
  const [text, setText] = useState("");
  const [composing, setComposing] = useState(false);
  const [clientId, setClientId] = useState(() => crypto.randomUUID());
  const client = useQueryClient();
  const post = useMutation({
    mutationFn: () => service.reply(submissionId, suggestionId, text.trim(), clientId),
    onSuccess: data => {
      client.setQueryData(["text-suggestions", submissionId, data.platform ?? ""], data);
      void client.invalidateQueries({ queryKey: ["text-suggestions", submissionId] });
      setText(""); setComposing(false); setClientId(crypto.randomUUID());
    },
  });
  const entries = replies.map(reply => <li key={reply.id} className="space-y-1 border-t border-blue-100 pt-3">
    <p className="text-xs font-medium">{reply.author_name}</p>
    <p className="text-[10px] text-muted-foreground">{format(new Date(reply.created_at), "MMM d, h:mm a zzz")}</p>
    <p className="whitespace-pre-wrap break-words text-sm">{reply.text}</p>
  </li>);
  if (!canReply && !entries.length) return null;
  return <div className="mt-3 space-y-3" aria-label="Suggestion discussion">
    {entries.length > 0 && <ul className="space-y-3">{entries}</ul>}
    {canReply && !composing && <Button size="sm" variant="ghost" onClick={() => { setComposing(true); post.reset(); }}>Reply</Button>}
    {canReply && composing && <form className="space-y-2 border-t border-blue-100 pt-3" onSubmit={event => { event.preventDefault(); if (text.trim() && !post.isPending) post.mutate(); }}>
      <Textarea autoFocus aria-label="Reply to suggestion" placeholder="Reply to this suggestion..." maxLength={5000} value={text} disabled={post.isPending}
        className="min-h-16 resize-y bg-background text-xs" onChange={event => { setText(event.target.value); if (post.isError) { post.reset(); setClientId(crypto.randomUUID()); } }} />
      <Button type="submit" variant="outline" size="sm" disabled={!text.trim() || post.isPending}>{post.isPending ? "Posting..." : "Post reply"}</Button><Button type="button" size="sm" variant="ghost" disabled={post.isPending} onClick={() => setComposing(false)}>Cancel</Button>
      {post.error && <p role="alert" className="text-xs text-destructive">{post.error.message} Your reply is kept here.</p>}
    </form>}
  </div>;
}
