import { footprint } from "./portfolio";
import Papa from "papaparse";
import type { Project } from "./projects";
import { years } from "./parcel";

const header = ["parcel_id", "year", "field_mg_ha", "current_method_mg_ha"];
export function template(parcels: Project[]) {
  return Papa.unparse(
    [
      header,
      ...parcels
        .filter((p) => p.id !== "example")
        .map((p) => [p.id, "", "", ""]),
    ],
    { escapeFormulae: true },
  );
}
function metrics(errors: number[]) {
  const mean = (values: number[]) =>
    values.reduce((a, b) => a + b, 0) / values.length;
  return {
    bias: mean(errors),
    mae: mean(errors.map(Math.abs)),
    rmse: Math.sqrt(mean(errors.map((v) => v * v))),
  };
}
export function compare(parcels: Project[], csv: string) {
  const { data, errors } = Papa.parse<string[]>(csv.trim(), {
    skipEmptyLines: "greedy",
    delimiter: ",",
  });
  if (
    errors.length ||
    data.shift()?.join(",") !== header.join(",") ||
    data.length < 1 ||
    data.length > 500
  )
    throw Error(
      "Use the template with 1–500 parcel rows. Keep all four columns.",
    );
  const byID = new Map(
    parcels.filter((p) => p.id !== "example").map((p) => [p.id, p]),
  );
  const used = new Set<string>();
  const pairs = data
    .map((values, i) => {
      const [id, year, field, current] = values.map((v) => v.trim());
      const p = byID.get(id);
      const row = "Row " + (i + 2) + ". ";
      if (values.length !== 4 || !p)
        throw Error(
          row +
            "Use a saved parcel ID from this browser. The example is excluded.",
        );
      const key = footprint(p.shape);
      if (used.has(key)) throw Error(row + "Include each boundary only once.");
      used.add(key);
      if (!/^\d{4}$/.test(year) || !years.includes(+year))
        throw Error(row + "Enter the measurement year from 2016 to 2025.");
      const number = (v: string) => {
        if (
          !/^\d+(\.\d+)?$/.test(v) ||
          !Number.isFinite((+v) ** 2) ||
          +v > 10000
        )
          throw Error(
            row +
              "Use a dry biomass estimate from 0 to 10,000 Mg/ha. Check units.",
          );
        return +v;
      };
      const ref = number(field);
      const value = p.report.series[years.indexOf(+year)];
      return {
        id,
        name: p.name,
        year,
        field: ref,
        value,
        delta: value - ref,
        current: current === "" ? null : number(current) - ref,
      };
    })
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  const benchmark = pairs.flatMap((p) =>
    p.current === null ? [] : [p.current],
  );
  if (benchmark.length && benchmark.length !== pairs.length)
    throw Error(
      "Enter the current method for every row or leave that column blank throughout.",
    );
  return {
    pairs,
    bull: metrics(pairs.map((p) => p.delta)),
    current: benchmark.length ? metrics(benchmark) : null,
  };
}
