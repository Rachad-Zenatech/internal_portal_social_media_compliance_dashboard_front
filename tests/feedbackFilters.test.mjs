import test from "node:test";
import assert from "node:assert/strict";
import { loadService } from "./loadTypeScriptService.mjs";

const outcome = loadService("reviewOutcome", {}, "lib");
const schedule = loadService("submissionSchedule", {
  "@/lib/reviewOutcome": outcome,
  "@/lib/contentCalendar": {},
}, "lib");
const { creatorFeedbackStage, CREATOR_FEEDBACK_FILTERS } = loadService("creatorFeedbackFilters", {
  "./submissionSchedule": schedule,
}, "lib");
const { splitFeedbackQueue } = loadService("screenerApprovalQueue", { "./reviewOutcome": outcome }, "lib");

test("creator filters replace approval and changes with feedback stages", () => {
  assert.deepEqual(Array.from(CREATOR_FEEDBACK_FILTERS, (filter) => filter.label), [
    "All", "Drafts", "Awaiting feedback", "Feedback complete", "Scheduled",
  ]);
});

test("post workflow groups include legacy outcomes without reclassifying an open review", () => {
  for (const status of ["CHANGES_REQUESTED", "APPROVED", "REJECTED"]) {
    assert.equal(creatorFeedbackStage({ status }), "FEEDBACK_COMPLETE");
  }
  assert.equal(creatorFeedbackStage({ status: "DRAFT" }), "DRAFT");
  assert.equal(creatorFeedbackStage({ status: "IN_REVIEW" }), "AWAITING_FEEDBACK");
  assert.equal(creatorFeedbackStage({ status: "IN_REVIEW", publish_after_changes: true }), "AWAITING_FEEDBACK");
});

test("script feedback returns to its creator after approval, edits or a change request", () => {
  for (const script_status of ["APPROVED", "EDITS_PROPOSED", "CHANGES_REQUESTED"]) {
    assert.equal(creatorFeedbackStage({ status: "DRAFT", script_status }), "FEEDBACK_COMPLETE");
  }
  assert.equal(creatorFeedbackStage({ status: "DRAFT", script_status: "IN_REVIEW" }), "AWAITING_FEEDBACK");
  assert.equal(creatorFeedbackStage({ status: "DRAFT", script_send_status: "PROCESSING" }), "AWAITING_FEEDBACK");
  assert.equal(creatorFeedbackStage({ status: "DRAFT", script_send_status: "FAILED" }), "DRAFT");
});

test("planned publication alone does not move completed feedback into Scheduled", () => {
  const posts = [
    { id: "waiting", status: "IN_REVIEW" },
    { id: "returned", status: "CHANGES_REQUESTED" },
    { id: "approved", status: "APPROVED", publish_at: "2026-12-01T12:00:00Z" },
    { id: "rejected", status: "REJECTED" },
    { id: "scheduled", status: "APPROVED" },
  ];
  const split = splitFeedbackQueue(posts, { "sub-scheduled": { scheduled_for: "2026-12-01T12:00:00Z" } });
  assert.deepEqual(Array.from(split.completed, (post) => post.id), ["returned", "approved", "rejected"]);
  assert.deepEqual(Array.from(split.scheduled, (post) => post.id), ["scheduled"]);
  assert.equal(creatorFeedbackStage({ status: "APPROVED", calendar_scheduled_for: "2026-12-01T12:00:00Z" }), "SCHEDULED");
});

test("invalid schedules and legacy final-edit permission do not hide completed feedback", () => {
  const split = splitFeedbackQueue([
    { id: "invalid", status: "APPROVED" },
    { id: "edits", status: "CHANGES_REQUESTED", publish_after_changes: true },
  ], {
    "sub-invalid": { scheduled_for: "invalid" },
    "sub-edits": { scheduled_for: "2026-12-01T12:00:00Z" },
  });
  assert.equal(split.completed.length, 2);
  assert.equal(split.scheduled.length, 0);
});

test("reviewer queues request the feedback API, preserve scope and count scheduled posts separately", async () => {
  for (const scope of ["all", "mine"]) {
    const queries = [];
    const requests = [];
    const posts = [{ id: "returned", status: "CHANGES_REQUESTED" }, { id: "scheduled", status: "APPROVED" }];
    const { useScreenerQueue } = loadService("useScreenerQueue", {
      react: { useMemo: (fn) => fn() },
      "@tanstack/react-query": {
        useQuery: (options) => {
          queries.push(options);
          const key = options.queryKey[1];
          return { data: key === "feedback_complete" ? posts : key === "counts" ? { awaiting_feedback: 2, feedback_complete: 2 } : [] };
        },
        useQueryClient: () => ({ fetchQuery: (options) => options.queryFn() }),
      },
      "@/components/submissions/submissionUi": { ANALYSING_REFETCH_MS: 1000, isAnalysing: () => false },
      "@/lib/contentCalendar": { useSentToSprout: () => ({ "sub-scheduled": { scheduled_for: "2026-12-01T12:00:00Z" } }) },
      "@/lib/screenerApprovalQueue": { splitFeedbackQueue },
      "@/services/submissionService": { submissionService: {
        reviewQueue: async (tab, search, requestedScope) => { requests.push([tab, requestedScope]); return posts; },
        reviewQueueCounts: async () => ({}),
      } },
    }, "hooks");
    const result = useScreenerQueue("feedback_complete", scope);
    assert.equal(result.queue.data[0].id, "returned");
    assert.equal(result.counts.data.feedback_complete, 1);
    assert.equal(result.counts.data.done, 1);
    assert.equal(result.counts.data.awaiting_feedback, 2);
    const active = queries.find((query) => query.queryKey[1] === "awaiting_feedback");
    assert.equal(active.enabled, false);
    await active.queryFn();
    assert.deepEqual(requests, [["awaiting_feedback", scope], ["feedback_complete", scope]]);
    assert.equal(queries.find((query) => query.queryKey[1] === "counts").refetchInterval, 10_000);
  }
});
