import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  calibrate,
  calibrationHeader,
  exportCheck,
} from "../src/lib/calibration";
import benchmark from "./validation/recheck.json";
import { fieldCaution, readShape } from "../src/lib/parcel";
import { example } from "../src/lib/example";
import { exportBatch } from "../src/lib/batch";
const csv = readFileSync("public/kashmir-2021.csv", "utf8");
const simple = [
  calibrationHeader,
  ...Array.from(
    { length: 20 },
    (_, i) =>
      "plot" +
      i +
      ",zone" +
      Math.floor(i / 4) +
      ",2021," +
      ((i % 4) + 1) +
      "," +
      (2 * ((i % 4) + 1) + 10),
  ),
].join("\n");
test("browser fit agrees with separate NumPy implementation on all three models", () => {
  const r = calibrate(csv);
  assert.equal(r.folds.length, 10);
  assert.equal(r.tests.length, 248);
  assert.equal(r.wins, 4);
  assert.equal(r.eligible, false);
  for (const [name, m] of [
    ["Raw CTrees", r.overall.raw],
    ["Local CTrees", r.overall.local],
    ["Training mean", r.overall.baseline],
  ] as const)
    for (const k of ["mae", "bias", "rmse"] as const)
      assert.equal(+m[k].toFixed(2), benchmark.main.models[name][k]);
  const check = calibrate(csv + "new,KUP,2021,111,");
  assert.equal(check.projections[0].estimate, null);
  assert.match(exportCheck(check), /withheld/);
});
test("changing a held-out label cannot change estimates for that zone", () => {
  const a = calibrate(simple),
    b = calibrate(simple.replace("2021,1,12", "2021,1,2000"));
  const predictions = (r: typeof a) =>
    r.tests
      .filter((p) => p.zone === "ZONE0")
      .map((p) => [p.baseline, p.estimate]);
  assert.deepEqual(predictions(a), predictions(b));
  assert.notEqual(a.overall.local.mae, b.overall.local.mae);
});
test("screening excludes out-of-range and unseen-zone targets", () => {
  const r = calibrate(
    simple + "\nin,zone1,2021,2.5,\nout,zone1,2021,5,\nother,unknown,2021,2,",
  );
  assert.equal(r.eligible, true);
  assert.deepEqual(
    r.projections.map((r) => r.estimate),
    [15, null, null],
  );
  assert.equal(r.tests.length, 20);
});
test("inconsistent years, duplicate identifiers, insufficient zones and invalid values rejected", () => {
  for (const change of [
    "plot1,zone0,2021,5,8",
    "new,zone0,2022,1,2",
    "new,zone0,2021,-1,2",
    "new,zone0,2021,2,Infinity",
  ])
    assert.throws(() => calibrate(simple + "\n" + change));
  assert.throws(() => calibrate(simple.replaceAll("zone2", "zone1")));
  assert.throws(() => calibrate(simple.replaceAll(/2021,\d,/g, "2021,1,")));
});
test("field warning travels with batch results near Kashmir only", () => {
  const shape = readShape({
    type: "Polygon",
    coordinates: [
      [
        [74, 34],
        [74.01, 34],
        [74.01, 34.01],
        [74, 34.01],
        [74, 34],
      ],
    ],
  });
  assert.match(fieldCaution(shape), /Kashmir/);
  assert.equal(fieldCaution(example), "");
  assert.match(exportBatch([{ shape, name: "test", row: 1 }]), /Kashmir/);
});
