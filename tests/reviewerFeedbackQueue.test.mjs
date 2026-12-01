import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync(new URL("../src/lib/reviewerFeedbackQueue.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } });
const exports = {};
new Function("exports", outputText)(exports);
const { isAwaitingPostFeedback } = exports;

test("dashboard includes feedback-only posts even when approval actions are disabled", () => {
  assert.equal(isAwaitingPostFeedback({ status: "IN_REVIEW", can_review: false, can_suggest_after_approval: true }), true);
  assert.equal(isAwaitingPostFeedback({ status: "IN_REVIEW", can_review: true }), true);
});

test("dashboard matches the screener status, including own posts visible to an admin", () => {
  for (const status of ["DRAFT", "APPROVED", "CHANGES_REQUESTED", "REJECTED", "PUBLISHED"]) {
    assert.equal(isAwaitingPostFeedback({ status, can_review: true, can_suggest_after_approval: true }), false);
  }
  assert.equal(isAwaitingPostFeedback({ status: "IN_REVIEW", can_review: false, can_suggest_after_approval: false }), true);
  assert.equal(isAwaitingPostFeedback({ status: "IN_REVIEW" }), true);
});
