import assert from "node:assert/strict";
import { test } from "node:test";
import { orderProfessionalQueue } from "./queue-policy";
import { summarizeResults } from "./result-policy";

const positions = ["C", "A", "B"].map((professionalId, initialPosition) => ({
  professionalId,
  initialPosition,
  enteredAt: 100,
}));
const eligible = new Set(["A", "B", "C"]);

test("completion at the activation millisecond still moves behind unserved members", () => {
  assert.deepEqual(
    orderProfessionalQueue(
      positions,
      new Map([["C", summarizeResults([100, 100, 100])]]),
      eligible,
    ),
    ["A", "B", "C"],
  );
});

test("saved draw stays stable until a third unique result completes a turn", () => {
  for (const instants of [[], [101], [101, 102]]) {
    assert.deepEqual(
      orderProfessionalQueue(positions, new Map([["C", summarizeResults(instants)]]), eligible),
      ["C", "A", "B"],
    );
  }
  assert.deepEqual(
    orderProfessionalQueue(
      positions,
      new Map([["C", summarizeResults([101, 102, 103])]]),
      eligible,
    ),
    ["A", "B", "C"],
  );
});

test("a result received away from the front still moves the completed turn to the end", () => {
  const results = new Map([
    ["A", summarizeResults([101, 102, 103])],
    ["B", summarizeResults([101, 102, 104])],
  ]);
  assert.deepEqual(orderProfessionalQueue(positions, results, eligible), ["C", "A", "B"]);
  results.set("A", summarizeResults([101, 102, 103, 105, 106, 107]));
  assert.deepEqual(orderProfessionalQueue(positions, results, eligible), ["C", "B", "A"]);
});

test("local eligibility does not lose the global position or mutate the draw", () => {
  const copy = structuredClone(positions);
  assert.deepEqual(orderProfessionalQueue(positions, new Map(), new Set(["B", "A"])), ["A", "B"]);
  assert.deepEqual(orderProfessionalQueue(positions, new Map(), eligible), ["C", "A", "B"]);
  assert.deepEqual(positions, copy);
  assert.throws(() => orderProfessionalQueue([...positions, positions[0]], new Map(), eligible));
});

test("newcomers join at their own entry time without losing earlier result credit", () => {
  const withNewcomer = [...positions, { professionalId: "D", initialPosition: 3, enteredAt: 200 }];
  const all = new Set([...eligible, "D"]);
  const results = new Map([["C", summarizeResults([110, 120, 150])]]);
  assert.deepEqual(orderProfessionalQueue(withNewcomer, results, all), ["A", "B", "C", "D"]);
  results.set("D", summarizeResults([110, 120, 130, 140, 150]));
  assert.equal(results.get("D")!.hasInitialPriority, false);
  assert.deepEqual(orderProfessionalQueue(withNewcomer, results, all), ["A", "B", "C", "D"]);
  results.set("C", summarizeResults([110, 120, 150, 210, 220, 230]));
  assert.deepEqual(orderProfessionalQueue(withNewcomer, results, all), ["A", "B", "D", "C"]);
});
