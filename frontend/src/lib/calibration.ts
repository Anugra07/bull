import Papa from "papaparse";
import { years } from "./parcel";

const columns = ["parcel_id", "zone", "year", "map_mg_ha", "field_mg_ha"];
export const calibrationHeader = columns.join(",");
type Sample = { id: string; zone: string; map: number; field: number };
const mean = (arr: number[]) => arr.reduce((sum, x) => sum + x, 0) / arr.length;
function fit(rows: Sample[]) {
  const x = mean(rows.map((r) => r.map)),
    y = mean(rows.map((r) => r.field));
  const variance = rows.reduce((s, r) => s + (r.map - x) ** 2, 0);
  if (variance < 1e-8)
    throw Error(
      "More variation in mapped biomass is required in every training set.",
    );
  const slope =
    rows.reduce((s, r) => s + (r.map - x) * (r.field - y), 0) / variance;
  const intercept = y - slope * x;
  return {
    slope,
    intercept,
    baseline: y,
    predict: (v: number) => Math.max(0, intercept + slope * v),
  };
}
function errors(values: number[]) {
  return {
    mae: mean(values.map(Math.abs)),
    bias: mean(values),
    rmse: Math.sqrt(mean(values.map((v) => v * v))),
  };
}
export function calibrate(csv: string) {
  const parsed = Papa.parse<string[]>(csv.trim(), {
    skipEmptyLines: "greedy",
    delimiter: ",",
  });
  const head = parsed.data.shift();
  if (
    parsed.errors.length ||
    head?.length !== 5 ||
    head.join(",") !== calibrationHeader ||
    parsed.data.length > 500
  )
    throw Error("Use the five template columns and at most 500 rows.");
  const ids = new Set<string>(),
    dates = new Set<string>();
  const known: Sample[] = [],
    targets: Omit<Sample, "field">[] = [];
  for (const [i, row] of parsed.data.entries()) {
    const [id, zone, year, map, field] = row.map((v) => v.trim());
    const valid = (value: string) =>
      /^\d+(\.\d+)?$/.test(value) && +value <= 10000;
    if (
      row.length !== 5 ||
      !id ||
      !zone ||
      id.length > 90 ||
      zone.length > 60 ||
      ids.has(id.toLowerCase()) ||
      !years.map(String).includes(year) ||
      !valid(map) ||
      (field !== "" && !valid(field))
    )
      throw Error(
        "Check row " +
          (i + 2) +
          ". Use a unique ID, zone, map year and valid dry biomass from 0 to 10,000 Mg/ha.",
      );
    ids.add(id.toLowerCase());
    dates.add(year);
    const values = { id, zone: zone.toUpperCase(), map: +map };
    if (field === "") targets.push(values);
    else known.push({ ...values, field: +field });
  }
  if (dates.size !== 1) throw Error("Use one map year per comparison.");
  const zones = [...new Set(known.map((r) => r.zone))].sort();
  if (known.length < 20 || zones.length < 5)
    throw Error(
      "Include at least 20 field records across at least five independent zones.",
    );
  const tests = zones.flatMap((zone) => {
    const train = known.filter((r) => r.zone !== zone);
    const held = known.filter((r) => r.zone === zone);
    if (held.length < 2)
      throw Error("Use at least two field records per zone.");
    const local = fit(train);
    return held.map((r) => ({
      ...r,
      estimate: local.predict(r.map),
      baseline: local.baseline,
    }));
  });
  function stats(rows: typeof tests) {
    return {
      raw: errors(rows.map((r) => r.map - r.field)),
      local: errors(rows.map((r) => r.estimate - r.field)),
      baseline: errors(rows.map((r) => r.baseline - r.field)),
    };
  }
  const overall = stats(tests);
  const folds = zones.map((zone) => {
    const rows = tests.filter((r) => r.zone === zone);
    const scores = stats(rows);
    return {
      zone,
      n: rows.length,
      ...scores,
      better: scores.local.mae < Math.min(scores.raw.mae, scores.baseline.mae),
    };
  });
  const wins = folds.filter((f) => f.better).length;
  const model = fit(known);
  const { raw, local, baseline } = overall;
  // A pilot screening rule, not a statistical significance test.
  const eligible =
    model.slope > 0 &&
    local.mae < 0.95 * Math.min(raw.mae, baseline.mae) &&
    local.rmse < Math.min(raw.rmse, baseline.rmse) &&
    wins * 3 >= zones.length * 2;
  const projections = targets.map((t) => {
    const peers = known.filter((r) => r.zone === t.zone);
    const within =
      peers.length > 0 &&
      t.map > 0 &&
      t.map >= Math.min(...peers.map((r) => r.map)) &&
      t.map <= Math.max(...peers.map((r) => r.map));
    const predicted = model.predict(t.map);
    const ok =
      eligible &&
      within &&
      folds.find((f) => f.zone === t.zone)?.better &&
      predicted <= Math.max(...known.map((r) => r.field)) &&
      predicted >= Math.min(...known.map((r) => r.field));
    return { ...t, estimate: ok ? predicted : null };
  });
  return {
    year: [...dates][0],
    tests,
    overall,
    folds,
    wins,
    eligible,
    projections,
  };
}
export function exportCheck(result: ReturnType<typeof calibrate>) {
  return Papa.unparse(
    [
      [
        "parcel_id",
        "zone",
        "year",
        "map_mg_ha",
        "field_mg_ha",
        "training_mean_mg_ha",
        "estimate_mg_ha",
        "status",
      ],
      ...result.tests.map((r) => [
        r.id,
        r.zone,
        result.year,
        r.map,
        r.field,
        r.baseline,
        r.estimate,
        "held-out zone",
      ]),
      ...result.projections.map((r) => [
        r.id,
        r.zone,
        result.year,
        r.map,
        null,
        null,
        r.estimate,
        r.estimate === null ? "withheld" : "exploratory",
      ]),
    ],
    { escapeFormulae: true },
  );
}
