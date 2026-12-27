import { test } from "node:test";
import assert from "node:assert/strict";
import { parseBatch, exportBatch } from "../src/lib/batch";
import { screen } from "../src/lib/group";
import { rangeSource } from "../src/lib/ranges";
import { assess } from "../src/lib/monitor";
import { interval } from "../src/lib/vegetation";
import { fit, evaluate } from "../src/lib/regional";
import { compare, template } from "../src/lib/comparison";
import { demo } from "../src/lib/projects";
import train from "./hindcast.json";
import holdout from "./validation/india.json";
import Papa from "papaparse";

function feature(i: number) {
  const x = 75.81 + (i % 25) * 0.0035,
    y = 12.44 + Math.floor(i / 25) * 0.0035,
    u = x + 0.0034,
    v = y + 0.0034;
  return {
    type: "Feature",
    properties: { name: i ? "Plot " + i : " =1+2" },
    geometry: {
      type: "Polygon",
      coordinates: [
        [
          [x, y],
          [u, y],
          [u, v],
          [x, v],
          [x, y],
        ],
      ],
    },
  };
}
const input = (features: unknown[]) =>
  JSON.stringify({ type: "FeatureCollection", features });
test("500 parcels share a native grid while retaining unique footprints", async () => {
  const features = Array.from({ length: 500 }, (_, i) => feature(i));
  assert.throws(() => parseBatch(input([...features, feature(500)])));
  const rows = parseBatch(input(features));
  const grid = async ([x, y, r, b]: number[]) => {
    const layer = Array.from(
      { length: (r - x) * (b - y) },
      (_, i) => x + (i % (r - x)) + y + Math.floor(i / (r - x)),
    );
    return { layers: Array(10).fill(layer), sem: null };
  };
  assert.equal(await screen(rows, grid), 1);
  assert.equal(rows.filter((r) => r.report).length, 500);
  for (const i of [0, 249, 499]) {
    const one = parseBatch(input([feature(i)]));
    await screen(one, grid);
    assert.deepEqual(rows[i].report?.series, one[0].report?.series);
  }
  assert.notDeepEqual(rows[0].report?.series, rows[499].report?.series);
  const csv = Papa.parse<string[]>(exportBatch(rows)).data;
  assert.equal(csv.length, 501);
  assert.equal(csv[1][1], "'=1+2");
});
test("invalid, duplicate and unavailable rows stay visible in CSV", async () => {
  const rows = parseBatch(input([feature(1), feature(1), null]));
  await screen(rows, async () => {
    throw Error();
  });
  assert.deepEqual(
    rows.map((r) => r.error),
    ["Source unavailable. Retry.", "Duplicate boundary.", "Invalid feature."],
  );
  assert.equal(Papa.parse(exportBatch(rows)).data.length, 4);
});
test("range coalescing, cancellation and invalid full responses", async (t) => {
  const call = t.mock.method(
    globalThis,
    "fetch",
    async () =>
      new Response(new Uint8Array([1, 2, 3, 4]), {
        status: 206,
        headers: { "content-range": "bytes 0-3/4", "content-length": "4" },
      }),
  );
  const controller = new AbortController();
  const src = rangeSource("https://example.invalid", controller.signal);
  const values = await src.fetch([
    { offset: 0, length: 3 },
    { offset: 2, length: 2 },
  ]);
  assert.equal(call.mock.callCount(), 1);
  assert.deepEqual([...new Uint8Array(values[1])], [3, 4]);
  controller.abort();
  await assert.rejects(src.fetch([{ offset: 0, length: 1 }]), /abort/i);
  call.mock.mockImplementation(async () => new Response("full"));
  await assert.rejects(
    rangeSource("https://example.invalid", AbortSignal.timeout(3000)).fetch([
      { offset: 0, length: 1 },
    ]),
    /Invalid raster range/,
  );
});
test("declines trigger once per new clear observation, stale references reset", () => {
  const before = {
    id: "a",
    date: "2026-10-01",
    ndvi: 0.75,
    total: 10,
    clear: 9,
  };
  const next = { ...before, date: "2026-10-10", ndvi: 0.5 };
  assert.equal(assess(before).status, "baseline");
  assert.equal(assess(next, before).status, "review decline");
  assert.equal(assess(next, next).status, "unchanged");
  assert.equal(assess(before, next).status, "unchanged");
  assert.equal(
    assess({ ...next, date: "2026-12-10" }, before).status,
    "reset after gap",
  );
  assert.equal(assess(next, before, 0.3).status, "observed");
  assert.throws(() => assess({ ...next, clear: 6 }, before));
  assert.throws(() => assess(next, before, 0));
});
test("historical windows are bounded to whole quarters", () => {
  assert.equal(
    interval({ year: 2020, quarter: 1 }),
    "2020-01-01T00:00:00Z/2020-03-31T23:59:59Z",
  );
  for (const year of [2017, 3020, 2020.1, NaN])
    assert.throws(() => interval({ year, quarter: 1 }));
  assert.throws(() => interval({ year: 2020, quarter: 5 }));
});
test("geographic split excludes test sites and years from regional fits", () => {
  const result = evaluate(train, holdout);
  assert.deepEqual(
    result.map((r) => [
      r.training,
      r.sites,
      r.regional.mae.toFixed(3),
      r.persistence.mae.toFixed(3),
    ]),
    [
      [5, 4, "1.148", "1.132"],
      [7, 8, "0.603", "0.594"],
    ],
  );
  assert.throws(() => evaluate(train, train));
  assert.equal(
    fit(train).annual,
    fit(
      train.map((p) => ({
        ...p,
        series: [...p.series.slice(0, 7), 999, 999, 999],
      })),
    ).annual,
  );
});
test("matched multi-sensor comparisons use the same field reference", () => {
  const real = [{ ...demo, id: "a" }];
  const header = template(real, true).split("\r\n")[0] + "\n";
  const r = compare(real, header + "a,2025,120,,119,123,121");
  assert.deepEqual(
    r.sensors.map((s) => s.bias),
    [-1, 3, 1],
  );
  assert.throws(() => compare(real, header + "a,2025,120,,119,,121"));
});
