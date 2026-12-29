import { test } from "node:test";
import assert from "node:assert/strict";
import { calculate, example } from "../site/engine.js";
const [options, rows] = example;
test("worked example", () => {
  const result = calculate(options, rows);
  assert.equal(result[0], "2");
  assert.equal(result[2].length, rows.length);
});
test("row boundaries", () => {
  assert.throws(() => calculate(options, []));
  assert.throws(() => calculate(options, Array(51).fill(rows[0])));
  assert.equal(calculate(options, Array(50).fill(rows[0]))[2].length, 50);
});
test("reject missing or malformed values", () => {
  for (const v of [
    "",
    null,
    NaN,
    "-1",
    "1e4",
    "0.0000001",
    "1,000",
    "9".repeat(40),
  ]) {
    assert.throws(() => calculate([v], rows));
    assert.throws(() => calculate(options, [[v]]));
  }
});
test("domain boundaries", () => {
  assert.equal(calculate([1, 0], [[0, 0, 0]])[0], "0");
  assert.equal(calculate([1, 0], [[0, 0.1, 0]])[2][0][2], "Order 1");
});

test("reject malformed shapes and preserve the original inputs", () => {
  const copy = structuredClone(example);
  assert.throws(() => calculate([], rows));
  assert.throws(() => calculate(options, new Array(1)));
  assert.throws(() => calculate(options, [[...rows[0], 1]]));
  const invalid = structuredClone(rows);
  invalid[0][0] = [invalid[0][0]];
  assert.throws(() => calculate(options, invalid));
  calculate(options, rows);
  assert.deepEqual(example, copy);
});

test("Stock at the delivery boundary", () => {
  const rows = calculate([7, 2], [[10, 2, 5], [9, 2, 5]])[2];
  assert.equal(rows[0][0], "Reorder");
  assert.equal(rows[1][0], "Short before delivery");
});

test("confirmed receipt before exhaustion prevents the shortage; a late one cannot erase it", () => {
  const report = calculate([7,2], [[9,2,5,3,4],[9,2,5,3,5]]);
  assert.equal(report[2][0][0], "Reorder");
  assert.equal(report[2][0][2], "Order 16");
  assert.equal(report[2][1][0], "Short before delivery");
  assert.match(report[2][1][1], /Stock cover about 4.50 days.*Possible shortage before delivery 1 units/);
});

test("late inbound constrains order amount before receipt; outside horizon ignored", () => {
  const report=calculate([2,0], [[0,10,2,100,3],[0,10,2,100,5]]);
  assert.equal(report[2][0][2],"Order 30");
  assert.equal(report[2][1][2],"Order 40");
  assert.match(report[2][1][1], /outside planning horizon/);
});

test("optional inbound fields require a coherent receipt, and old rows still work", () => {
  assert.deepEqual(calculate([1,0],[[10,5,1]]), calculate([1,0],[[10,5,1,"",""]]));
  assert.throws(() => calculate([1,0],[[10,5,1,3,""]]));
  assert.throws(() => calculate([1,0],[[10,5,1,"",3]]));
  assert.equal(calculate([1,0],[[0,0,1,100,1]])[0],"0");
  assert.equal(calculate([1,0],[[0,2,1,2,0]])[2][0][0],"Reorder");
});
