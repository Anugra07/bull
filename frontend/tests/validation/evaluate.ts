// Burt et al. 2021 table 1, DOI 10.1098/rsos.201458 (CC BY 4.0).
// Use the literature density first, without information from the harvested stem.
import { readFileSync } from "node:fs";
import { inventory } from "../../src/lib/inventory";
import { outlook } from "../../src/lib/parcel";
import india from "./india.json";
const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
function scores(errors: number[]) {
  return {
    n: errors.length,
    bias: mean(errors),
    mae: mean(errors.map(Math.abs)),
    rmse: Math.sqrt(mean(errors.map((n) => n * n))),
  };
}
const trees = readFileSync(new URL("./burt.csv", import.meta.url), "utf8")
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .map((row) => {
    const [id, d, h, literature, measured, stem] = row.split(",");
    const predict = (value: string) =>
      1000 *
      inventory(
        ["id,dbh_cm,height_m,density_g_cm3", [id, d, h, value].join(",")].join(
          "\n",
        ),
      ).biomass;
    return {
      id,
      kg: Number(measured),
      literature: predict(literature),
      stem: predict(stem),
    };
  });
const mapErrors = india.flatMap(({ series }) =>
  [7, 8, 9].map((i) => {
    const earlier = series.slice(0, i);
    const last = outlook(earlier).value;
    return {
      persistence: last - series[i],
      trend: Math.max(0, last + (last - earlier.at(-4)!) / 3) - series[i],
    };
  }),
);
export const evaluation = {
  trees,
  inventoryKg: scores(trees.map((t) => t.literature - t.kg)),
  stemKg: scores(trees.map((t) => t.stem - t.kg)),
  totalPercent:
    100 *
    (mean(trees.map((t) => t.literature)) / mean(trees.map((t) => t.kg)) - 1),
  mapMgHa: scores(mapErrors.map((m) => m.persistence)),
  trendMgHa: scores(mapErrors.map((m) => m.trend)),
};
