import { apiClient } from "./apiClient";
import type { SuggestionGroup, TextSuggestionState } from "@/types/textSuggestion";
const quiet = { skipGlobalLoading: true };
const path = (id: string) => `/api/submissions/${id}/text-suggestions`;
export const textSuggestionService = {
  get: (id: string, platform: string, signal?: AbortSignal) =>
    apiClient.get<TextSuggestionState>(path(id) + (platform ? `?platform=${encodeURIComponent(platform)}` : ""), { ...quiet, signal }),
  save: (id: string, data: { revision: string; text: string; html: string | null; platform: string | null; edit_session: string | null; groups: SuggestionGroup[] }) =>
    apiClient.post<TextSuggestionState>(path(id), data, quiet),
  saveText: (id: string, data: { revision: string; text: string; html: string | null; platform: string | null; edit_session: string | null }) =>
    apiClient.patch<TextSuggestionState>(`/api/submissions/${id}/review-text`, data, quiet),
  saveCreatorText: (id: string, data: { revision: string; text: string; html: string | null; platform: string | null; edit_session: string | null; groups: SuggestionGroup[] }) =>
    apiClient.put<TextSuggestionState>(`/api/submissions/${id}/review-text`, data, quiet),
  history: (id: string, action: "UNDO" | "REDO", revision: string) =>
    apiClient.post<TextSuggestionState>(`/api/submissions/${id}/text-suggestion-history`, { action, revision }, quiet),
  resolve: (id: string, suggestion: string, revision: string, decision: "ACCEPTED" | "REJECTED" | "WITHDRAWN") =>
    apiClient.patch<TextSuggestionState>(`${path(id)}/${suggestion}`, { revision, decision }, quiet),
  session: (id: string, session_id: string, action: "acquire" | "renew" | "release", platform: string) =>
    apiClient.post<TextSuggestionState>(`/api/submissions/${id}/text-edit-session`, { session_id, action, platform: platform || null }, quiet),
  reply: (id: string, suggestion: string, text: string, client_id: string) =>
    apiClient.post<TextSuggestionState>(`${path(id)}/${suggestion}/replies`, { text, client_id }, quiet),
};
