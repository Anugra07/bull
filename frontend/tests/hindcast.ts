/** Fixed 0.02° evaluation windows. Run with npx tsx tests/hindcast.ts. */
import { analyze } from "../src/lib/ctrees";
import { outlook, readShape } from "../src/lib/parcel";
import { writeFileSync } from "node:fs";
const coordinates = [
  [75.72, 12.38],
  [76.55, 11.65],
  [74.88, 14.68],
  [78.1, 10.18],
  [77.06, 8.57],
  [73.63, 18.82],
  [80.63, 22.27],
  [85.05, 21.57],
  [93.34, 26.61],
  [88.81, 21.91],
  [91.8, 25.4],
  [79.45, 29.45],
  [100.6, 4.8],
  [115.45, 0.84],
  [110.67, -7.3],
  [25.2, 0.6],
  [12.35, -0.49],
  [36.9, -0.42],
  [-61.1, -3.02],
  [-55.15, -11.64],
  [-75.08, -9.01],
  [-84.04, 10.39],
  [-90.01, 16.64],
  [145.48, -16.28],
];
async function run() {
  const windows = [];
  for (const [x, y] of coordinates) {
    const shape = readShape({
      type: "Polygon",
      coordinates: [
        [
          [x, y],
          [x + 0.02, y],
          [x + 0.02, y + 0.02],
          [x, y + 0.02],
          [x, y],
        ],
      ],
    });
    try {
      const { series } = await analyze(shape);
      windows.push({ x, y, series });
      writeFileSync("tests/hindcast.json", JSON.stringify(windows));
      console.log("ok", x, y);
    } catch (err) {
      console.error("excluded", x, y, String(err));
    }
  }
  const stats = windows.flatMap(({ series: s }) =>
    [7, 8, 9].map((i) => {
      const a = s.slice(0, i),
        last = s[i - 1],
        target = s[i];
      return [
        last,
        Math.max(0, last + (last - s[i - 4]) / 3),
        outlook(a).trend < outlook(a).flat
          ? Math.max(0, last + (last - s[i - 4]) / 3)
          : last,
      ].map((value) => Math.abs(value - target));
    }),
  );
  console.log(
    stats.length,
    "MAE persistence, drift, adaptive",
    [0, 1, 2].map((k) => stats.reduce((s, e) => s + e[k], 0) / stats.length),
  );
}
void run();
