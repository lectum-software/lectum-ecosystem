import assert from "node:assert/strict";
import { test } from "node:test";
import { shuffleInitialProfessionals } from "./activation-repository";

test("initial draw is a permutation without duplicate chances or input mutation", () => {
  const ids = Object.freeze(["A", "B", "C", "A", "D", "E"]);
  for (let trial = 0; trial < 100; trial += 1) {
    const result = shuffleInitialProfessionals(ids);
    assert.deepEqual(result.toSorted(), ["A", "B", "C", "D", "E"]);
  }
  assert.deepEqual(ids, ["A", "B", "C", "A", "D", "E"]);
});

test("initial draw rejects ambiguous identities and accepts a single professional", () => {
  for (const id of ["", " A", "A "]) assert.throws(() => shuffleInitialProfessionals([id]));
  assert.deepEqual(shuffleInitialProfessionals(["A"]), ["A"]);
});
