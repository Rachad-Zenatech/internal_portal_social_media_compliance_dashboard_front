import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const require = createRequire(import.meta.url);
let selected = "open", comments = [];
const imports = {
  "@/hooks/useReview": {
    useReviewComments: () => ({ comments: comments.filter(c => !c.deleted_at), allComments: comments,
      isLoading: false, resolve: { mutate() {} }, remove: { mutate() {} } }),
    useCommentReply: () => ({ setReplyTo() {} }),
  },
  "@/lib/AuthContext": { useAuth: () => ({ user: { id: "reviewer" } }) },
  "@/hooks/useUserTimezone": { useUserTimezone() {} },
  "@/lib/userDates": { format: () => "Dec 1" },
  "@/components/ui/button": { Button: ({ children, ...props }) => React.createElement("button", props, children) },
  "@/hooks/useSuggestionNavigation": { clearSuggestionFocus() {}, focusSuggestion() {}, useDismissSuggestionHighlight() {},
    useSuggestionNavigation: () => ({ focus: null, draft: null }) },
  "@/hooks/useTextSuggestions": { useTextSuggestions: () => ({ query: { data: { can_reply: false, can_resolve: false,
    suggestions: [{ id: "edit-open", status: "PENDING" }, { id: "edit-accepted", status: "ACCEPTED" }] } }, resolve: {} }) },
  "@/lib/suggestionAlternatives": { suggestionsOverlap: () => false },
  "@/components/ui/tabs": {
    Tabs: ({ children }) => React.createElement("div", null, children),
    TabsList: ({ children }) => React.createElement("div", null, children),
    TabsTrigger: ({ children }) => React.createElement("button", null, children),
    TabsContent: ({ children, value }) => value === selected ? React.createElement("div", null, children) : null,
  },
  "./TextSuggestionCard": { __esModule: true, default: ({ item }) => React.createElement("p", null, item.id) },
  "./CreatorSuggestionHistory": { __esModule: true, default: () => null },
  "./DraftTextSuggestions": { __esModule: true, default: () => null },
  "@/components/submissions/PanelComposer": { __esModule: true, default: () => null },
};
function load(path) {
  const source = readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } });
  const context = { exports: {}, require: name => imports[name] ?? require(name) };
  vm.runInNewContext(outputText, context);
  return context.exports;
}
imports["@/lib/commentStatus"] = load("lib/commentStatus.ts");
imports["@/components/submissions/commentParts"] = load("components/submissions/commentParts.tsx");
imports["@/components/submissions/CommentCard"] = load("components/submissions/CommentCard.tsx");
imports["@/components/submissions/CommentThread"] = { __esModule: true, default: load("components/submissions/CommentThread.tsx").default };
imports["./SuggestionComments"] = load("components/submissions/SuggestionComments.tsx");
const Panel = load("components/submissions/ReviewCommentsPanel.tsx").default;
const comment = (id, changes = {}) => ({ id, submission_id: "post", body: id + " body", category: "NOTE", from_reviewer: true,
  version_number: 1, author_name: "Reviewer", created_at: "2026-12-01T14:00:00Z", can_delete: true, ...changes });
const render = tab => { selected = tab; return renderToStaticMarkup(React.createElement(Panel, { submissionId: "post", creator: false, canComment: true })); };

test("open and closed tabs combine comment and text-edit counts and label archived comments", () => {
  comments = [comment("open-note"), comment("resolved-note", { resolved_at: "2026-12-01" }), comment("deleted-note", { deleted_at: "2026-12-01" })];
  const open = render("open");
  assert.match(open, /Open suggestions \(2\)/); assert.match(open, /Closed suggestions \(3\)/);
  assert.match(open, /open-note body/); assert.match(open, /edit-open/);
  assert.doesNotMatch(open, /resolved-note body|deleted-note body|edit-accepted/);
  const closed = render("closed");
  assert.match(closed, /resolved-note body/); assert.match(closed, /> Resolved/);
  assert.match(closed, /deleted-note body/); assert.match(closed, />Deleted</);
  assert.match(closed, /edit-accepted/); assert.doesNotMatch(closed, /open-note body|edit-open/);
});

test("a deleted comment is read-only and deletion takes precedence over resolution", () => {
  const item = comment("deleted", { deleted_at: "2026-12-01", resolved_at: "2026-12-01" });
  assert.equal(imports["@/lib/commentStatus"].commentStatus(item), "Deleted");
  const html = renderToStaticMarkup(React.createElement(imports["@/components/submissions/CommentCard"].CommentItem,
    { c: item, canResolve: true, highlighted: false, onDelete() {}, onReply() {}, onResolve() {}, onJump() {} }));
  assert.match(html, /Deleted/); assert.doesNotMatch(html, /Delete comment|Mark resolved|Reopen|>Reply</);
});

test("open replies remain visible when their parent was resolved or deleted", () => {
  comments = [comment("parent", { deleted_at: "2026-12-01" }), comment("reply", { reply_to_id: "parent" })];
  assert.match(render("open"), /reply body/); assert.doesNotMatch(render("open"), /parent body/);
  assert.match(render("closed"), /parent body/); assert.doesNotMatch(render("closed"), /reply body/);
});
