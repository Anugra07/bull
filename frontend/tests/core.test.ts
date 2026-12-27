import test from "node:test";
import assert from "node:assert/strict";
import {
  aggregate,
  hectares,
  readShape,
  weights,
  tileWindow,
  outlook,
  factor,
} from "../src/lib/parcel";
import { inventory } from "../src/lib/inventory";
import { boundary } from "../src/lib/projects";
import { ndvi } from "../src/lib/vegetation";
import { example } from "../src/lib/example";
import data from "./hindcast.json";
import sample from "../src/lib/sample.json";
import model from "../src/lib/harvest.json";
import { POST } from "../app/api/analyze/route";
const ring = (offset = 0, size = 0.01) => [
  [77 + offset, 12],
  [77 + offset + size, 12],
  [77 + offset + size, 12 + size],
  [77 + offset, 12 + size],
  [77 + offset, 12],
];
const polygon = { type: "Polygon" as const, coordinates: [ring()] };
const series = (v: number) =>
  Array.from({ length: 10 }, () => new Array(2000).fill(v));
test("GIS crosscheck for area and 2025 stock", () => {
  assert.ok(Math.abs(hectares(example) - 805.73411756) < 1e-6);
  assert.equal(Math.round(sample.ha * sample.series[9] * factor), 47825);
  assert.ok(Math.abs(sample.series[9] - 126.28889292) < 0.00001);
});
test("boundary validation accepts a single feature and ignores untrusted properties", () => {
  assert.deepEqual(
    readShape({
      type: "FeatureCollection",
      features: [{ type: "Feature", geometry: polygon, properties: { ha: 3 } }],
    }),
    polygon,
  );
});
test("reject bowties, oversized, tiny, open, repeated and non-numeric vertices", () => {
  for (const coords of [
    ring(0, 2),
    ring(0, 0.0001),
    ring().slice(0, 4),
    [...ring(), ring()[0]],
    [
      [1, 1],
      [2, 2],
      [1, 2],
      [2, 1],
      [1, 1],
    ],
    [
      [1, 1],
      ["a", 1],
      [2, 1],
      [1, 1],
    ],
    ring(200),
  ])
    assert.throws(() => readShape({ type: "Polygon", coordinates: [coords] }));
});
test("multi-parcel area and intersection rejection", () => {
  const m = readShape({
    type: "MultiPolygon",
    coordinates: [[ring()], [ring(0.02)]],
  });
  assert.ok(Math.abs(hectares(m) - 2 * hectares(polygon)) < 0.000001);
  assert.throws(() =>
    readShape({ type: "MultiPolygon", coordinates: [[ring()], [ring(0.004)]] }),
  );
});
test("interior rings reduce cell weights and bad holes fail", () => {
  const hole = ring(0.002, 0.003).map(([x, y]) => [x, y + 0.003]);
  const p = readShape({ type: "Polygon", coordinates: [ring(), hole] });
  assert.ok(
    Math.abs(
      weights(p).reduce((a, v) => a + v.ha, 0) /
        weights(polygon).reduce((a, v) => a + v.ha, 0) -
        0.91,
    ) < 0.0001,
  );
  assert.throws(() =>
    readShape({ type: "Polygon", coordinates: [ring(), ring(0.04)] }),
  );
});
test("shape to native raster window", () => {
  const [x, y, r, b] = tileWindow(polygon);
  assert.ok(x > 0 && y > 0 && r - x <= 13 && b - y <= 13);
});
test("unit scale, uncertainty and missing-data policy", () => {
  const inputs = series(352);
  const result = aggregate(polygon, inputs, inputs[0]);
  assert.ok(Math.abs(result.series[9] - 35.2) < 1e-6);
  assert.equal(result.uncertainty, result.series[9]);
  inputs[2].fill(-9999);
  assert.throws(() => aggregate(polygon, inputs, null), /coverage/);
  assert.throws(() => aggregate(polygon, series(0), null), /woody/);
});
test("exclude the same missing footprint for every year, keep valid zero", () => {
  const inputs = series(200),
    i = weights(polygon)[5].i;
  inputs[0][i] = -9999;
  inputs[1][i] = 10000;
  inputs[2].fill(0);
  const r = aggregate(polygon, inputs, null);
  assert.equal(r.series[2], 0);
  assert.ok(Math.abs(r.series[1] - 20) < 1e-7);
  assert.ok(r.coverage < 1);
  assert.equal(r.uncertainty, null);
});
test("outlook remains conservative even when local drift fits perfectly", () => {
  assert.deepEqual(outlook([1, 2, 3, 4, 5, 6]), {
    value: 6,
    method: "Last observed level",
    flat: 1,
    trend: 0,
  });
});
test("replay temporal benchmark with no future observations for model choice", () => {
  const metrics = data.flatMap(({ series: s }) =>
    [7, 8, 9].map((i) => {
      const a = s.slice(0, i),
        last = a.at(-1)!,
        drift = Math.max(0, last + (last - a.at(-4)!) / 3);
      const r = outlook(a);
      return [r.value, drift, r.trend < r.flat ? drift : last].map((v) =>
        Math.abs(v - s[i]),
      );
    }),
  );
  assert.equal(metrics.length, 66);
  const mae = [0, 1, 2].map((i) =>
    Number((metrics.reduce((n, r) => n + r[i], 0) / metrics.length).toFixed(3)),
  );
  assert.deepEqual(mae, [1.368, 1.524, 1.408]);
});
const columns = "id,dbh_cm,height_m,density_g_cm3\n";
test("tree mass is kg per tree converted to Mg for the inventory", () => {
  const r = inventory(columns + "a,25,13,0.57\nb,25,13,0.57");
  assert.equal(r.count, 2);
  assert.ok(
    Math.abs(
      r.biomass -
        (2 * model.scale * (0.57 * 25 * 25 * 13) ** model.power) / 1000,
    ) < 1e-12,
  );
  assert.ok(model.full.maeKg < model.baseline.maeKg);
});
test("inventory rejects duplicate, missing and out of domain measurements", () => {
  for (const body of [
    "a,2,4,.5",
    "a,20,8,",
    "a,20,10,.44\na,20,10,.44",
    "a,20,-1,.2",
    "a,25,13,1.8",
  ])
    assert.throws(() => inventory(columns + body));
});
test("NDVI rejects missing bands and uses normalized difference", () => {
  assert.equal(ndvi(1000, 3000), 0.5);
  assert.equal(ndvi(0, 2000), null);
});
test("bad inputs never reach remote data", async () => {
  const invoke = (body: string, headers = {}) =>
    POST(
      new Request("http://localhost/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body,
      }),
    );
  assert.equal((await invoke("{")).status, 422);
  assert.equal((await invoke("{}")).status, 422);
  assert.equal((await invoke(" ".repeat(66000))).status, 413);
  assert.equal(
    (await invoke("{}", { "Content-Type": "text/plain" })).status,
    415,
  );
  assert.equal(
    (await invoke("{}", { "sec-fetch-site": "cross-site" })).status,
    403,
  );
  assert.throws(() => boundary('{"type":"Point"}'));
});
test("upstream failure returns a retryable error and never invents data", async (t) => {
  const network = t.mock.method(globalThis, "fetch", async () => {
    throw Error("offline");
  });
  const result = await POST(
    new Request("https://localhost/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(example),
    }),
  );
  assert.equal(result.status, 503);
  assert.equal(result.headers.get("cache-control"), "no-store");
  const data = await result.json();
  assert.equal(data.series, undefined);
  assert.ok(network.mock.callCount() > 0);
});

import { workerPool } from "../src/lib/traffic";
import { compare, template } from "../src/lib/comparison";
import { demo } from "../src/lib/projects";
test("limit chunked input by UTF-8 bytes and reject unsupported layers", async () => {
  const invoke = (body: string, query = "") =>
    POST(
      new Request("https://localhost/api/analyze" + query, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      }),
    );
  assert.equal((await invoke("é".repeat(33000))).status, 413);
  assert.equal((await invoke("{}", "?layer=wind")).status, 400);
});
test("workers share identical reads and release failed and completed jobs", async () => {
  const run = workerPool(1);
  let calls = 0;
  const job = async () => ++calls;
  const all = Array.from({ length: 100 }, () => run("a", job));
  assert.equal(run("b", job), null);
  assert.deepEqual(await Promise.all(all), Array(100).fill(1));
  await assert.rejects(
    run("b", async () => {
      throw Error("network");
    })!,
  );
  assert.equal(await run("a", job), 2);
});
const parcels = [
  {
    ...demo,
    id: "a",
    shape: polygon,
    report: {
      ...demo.report,
      series: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
    },
  },
  {
    ...demo,
    id: "b",
    shape: { ...polygon, coordinates: [ring(0.02)] },
    report: {
      ...demo.report,
      series: [20, 21, 22, 23, 24, 25, 26, 27, 28, 29],
    },
  },
];
const fields = template(parcels).split("\r\n")[0] + "\n";
test("survey years, ranking, error sign and paired comparison", () => {
  const r = compare(parcels, fields + "a,2016,10,9\nb,2025,32,30");
  assert.deepEqual(r.bull, { bias: -1, mae: 2, rmse: Math.sqrt(5) });
  assert.equal(r.pairs[0].id, "b");
  assert.equal(r.current?.mae, 1.5);
  assert.equal(compare(parcels, fields + "a,2016,0,").current, null);
  assert.equal(template([demo]), fields.trim());
});
test("invalid measurements, unknowns, duplicate sites and partial baselines fail closed", () => {
  for (const row of [
    "a,2026,9,",
    "example,2020,13,",
    "a,2019,,",
    "a,2019,-1,",
    "a,2022,1,2\na,2021,2,2",
    "a,2022,1,2\nb,2022,3,",
    "a,2020,NaN,",
    "a,2020,0xff,",
    "a,2020,2,3,4",
  ])
    assert.throws(() => compare(parcels, fields + row));
});
import { footprint, portfolio } from "../src/lib/portfolio";
import { evaluation } from "./validation/evaluate";
test("Independent harvest check stays reproducible without fitting to the four trees", () => {
  assert.equal(evaluation.inventoryKg.n, 4);
  assert.equal(evaluation.inventoryKg.mae.toFixed(2), "2113.87");
  assert.equal(evaluation.totalPercent.toFixed(2), "11.72");
  assert.equal(evaluation.mapMgHa.n, 36);
  assert.equal(evaluation.mapMgHa.mae.toFixed(3), "0.774");
  assert.equal(evaluation.trendMgHa.mae.toFixed(3), "0.958");
});
test("inventory identifies the stem with the largest estimated mass", () => {
  const m = inventory(columns + "a,25,13,0.57\nb,80,30,0.6");
  assert.equal(m.largest.id, "b");
  assert.ok(m.largest.share > 0.9 && m.largest.share < 1);
});
test("portfolio and validation recognize rotated, reversed and multipart repeats", () => {
  const [a, b, c, d] = ring();
  const reversed = {
    ...parcels[0],
    id: "copy",
    shape: readShape({
      type: "MultiPolygon",
      coordinates: [[[c, b, a, d, c]]],
    }),
  };
  assert.equal(footprint(reversed.shape), footprint(polygon));
  assert.deepEqual(
    portfolio([demo, reversed, ...parcels], 2020).map((x) => [
      x.p.id,
      x.change,
    ]),
    [
      ["copy", 5],
      ["b", 5],
    ],
  );
  assert.throws(
    () => compare([...parcels, reversed], fields + "a,2017,1,\ncopy,2019,2,"),
    /once/,
  );
});
