import test from "node:test";
import assert from "node:assert/strict";
import { loadService } from "./loadTypeScriptService.mjs";

const { planTeamMove } = loadService("managerTeams", {}, "lib");
const data = {
  managers: [
    { id: "m1", name: "Manager A", brand_codes: ["A", "shared"] },
    { id: "m2", name: "Manager B", brand_codes: ["B", "shared"] },
  ],
  reviewers: [{ id: "r1", name: "Riley", manager_id: "m1", brand_codes: ["A", "shared"] }],
  brands: [{ code: "A", name: "Brand A" }, { code: "B", name: "Brand B" }, { code: "shared", name: "Shared brand" }],
};

test("moving teams previews gained and lost brands while preserving shared access", () => {
  const move = planTeamMove(data, "r1", "m2");
  assert.deepEqual(Array.from(move.addedBrands, (brand) => brand.code), ["B"]);
  assert.deepEqual(Array.from(move.removedBrands, (brand) => brand.code), ["A"]);
  assert.equal(move.reviewer.manager_id, "m1");
  assert.equal(move.manager.id, "m2");
});

test("unassigning previews all inherited brands being removed", () => {
  const move = planTeamMove(data, "r1", null);
  assert.equal(move.manager, null);
  assert.equal(move.addedBrands.length, 0);
  assert.deepEqual(Array.from(move.removedBrands, (brand) => brand.code), ["A", "shared"]);
});

test("no-op drops, creators, managers and invalid targets cannot create a move", () => {
  for (const [person, manager] of [["r1", "m1"], ["creator", "m2"], ["m1", "m2"], ["r1", "unknown"]]) {
    assert.equal(planTeamMove(data, person, manager), null);
  }
});

test("the service sends the previous manager to reject concurrent changes", async () => {
  let request;
  const { managerTeamService } = loadService("managerTeamService", {
    "@/services/apiClient": { apiClient: { put: async (path, body) => { request = { path, body }; } } },
  });
  await managerTeamService.move(planTeamMove(data, "r1", "m2"));
  assert.equal(request.path, "/api/configuration/reviewer-teams/r1");
  assert.equal(request.body.manager_id, "m2");
  assert.equal(request.body.expected_manager_id, "m1");
});
