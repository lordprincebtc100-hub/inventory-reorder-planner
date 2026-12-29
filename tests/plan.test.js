import test from "node:test";
import assert from "node:assert/strict";
import { example } from "../site/engine.js";
import { stress, encode, decode } from "../site/plan.js";

const plan = [example[0].map(String), example[1].map(r => r.map(String)), example[2]];
test("scenario is independent of the editable plan", () => {
  const before = structuredClone(plan);
  assert.equal(stress(...plan)[0], "2");
  assert.deepEqual(plan, before);
});
test("restore recomputes validated fields", () => {
  assert.deepEqual(decode(encode(...plan)), plan);
  assert.throws(() => decode(encode(...plan).replace("/v2", "/v3")));
  assert.throws(() => decode(encode(plan[0], plan[1], [])));
  assert.throws(() => decode(encode(plan[0], plan[1].map(row => row.map(() => "-1")), plan[2])));
});

test("reopen a plan containing pasted amounts with surrounding spaces", () => {
  const pasted = plan[1].map(row => row.map(value => " " + value + " "));
  assert.deepEqual(decode(encode(plan[0], pasted, plan[2])), plan);
});

test("stress moves confirmed inbound as well as planned order arrival", () => {
  const rows = [[9,2,5,3,4]];
  const result=stress([7,2],rows);
  assert.match(result[2][0][1], /Inbound 3 units at day 6.*Stock cover about 4.50 days/);
  assert.deepEqual(rows, [[9,2,5,3,4]]);
});

test("restore legacy v1 rows without losing data", () => {
  const oldRows=plan[1].map(row=>row.slice(0,3));
  const old=JSON.stringify({format:"inventory-reorder-planner/v1",options:plan[0],rows:oldRows,labels:plan[2]});
  assert.deepEqual(decode(old),plan);
});
