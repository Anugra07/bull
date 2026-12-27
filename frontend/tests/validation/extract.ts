import { readFileSync, writeFileSync } from "node:fs";
import { raster } from "../../src/lib/ctrees";
type Point = {
  x: number;
  y: number;
  group: string;
  field: number;
  ndvi: number;
};
async function extract() {
  const plots: Point[] = JSON.parse(readFileSync("plots.json", "utf8"));
  const xs = plots.map((p) => p.x),
    ys = plots.map((p) => p.y);
  const x = Math.min(...xs),
    y = Math.min(...ys),
    width = Math.max(...xs) - x + 1;
  const map = await raster(
    2021,
    false,
    [x, y, x + width, Math.max(...ys) + 1],
    AbortSignal.timeout(180000),
  );
  // Keep the matching cell identifier only in the scratch output, for leakage checks.
  const pairs = plots.map((p) => {
    const i = (p.y - y) * width + p.x - x;
    return {
      group: p.group,
      field: p.field,
      ndvi: p.ndvi,
      cell: i,
      ctrees: map[i] / 10,
    };
  });
  writeFileSync("pairs.json", JSON.stringify(pairs));
}
extract().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
