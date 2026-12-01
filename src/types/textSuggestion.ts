export interface SuggestionReply { id: string; author_id: string; author_name: string; created_at: string; text: string; }
export interface SuggestionGroup { before_start: number; before_end: number; after_start: number; after_end: number; before_text: string; after_text: string; }
export interface TextSuggestion {
  id: string; start: number; end: number; before_html: string; after_html: string;
  before_text: string; after_text: string; formatting: boolean; applicable: boolean;
  author_id: string; author_name: string; created_at: string; version: number;
  platform: string | null; status: "PENDING" | "ACCEPTED" | "REJECTED" | "WITHDRAWN";
  revision?: string; can_withdraw?: boolean; resolution_note?: string; resolved_at?: string; replies?: SuggestionReply[];
}
export interface TextSuggestionState {
  text: string; html: string; revision: string; platform: string | null; platforms: string[];
  can_undo?: boolean; can_redo?: boolean; history_revision?: string | null;
  can_edit_text?: boolean; can_suggest: boolean; can_resolve: boolean; can_reply: boolean; pending_count: number; suggestions: TextSuggestion[];
  editing: { owner_id: string; owner_name: string; expires_at: string } | null;
}
