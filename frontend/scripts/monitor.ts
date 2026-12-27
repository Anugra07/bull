import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
  statSync,
  openSync,
  closeSync,
  unlinkSync,
} from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { parseBatch } from "../src/lib/batch";
import { footprint } from "../src/lib/portfolio";
import { vegetation } from "../src/lib/vegetation";
import { assess, type Observation } from "../src/lib/monitor";

const [input, dir, watch] = process.argv.slice(2);
const threshold = Number(process.env.BULL_NDVI_DROP ?? 0.12);
type RecordSet = { latest: Record<string, Observation>; alerts: unknown[] };
async function run() {
  if (
    !input ||
    !dir ||
    (watch && watch !== "--watch") ||
    statSync(input).size > 8000000 ||
    !(threshold > 0 && threshold <= 2)
  )
    throw Error(
      "Use parcels.geojson private-directory [--watch] and a drop threshold in (0, 2].",
    );
  const rows = parseBatch(readFileSync(input, "utf8"));
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const path = join(dir, "monitor.json"),
    lock = path + ".lock";
  const fd = openSync(lock, "wx", 0o600);
  try {
    const state: RecordSet = existsSync(path)
      ? JSON.parse(readFileSync(path, "utf8"))
      : { latest: {}, alerts: [] };
    const checks = [];
    let failures = 0;
    for (const { shape, name, row, error } of rows) {
      if (!shape) {
        checks.push({ row, name, error });
        failures++;
        continue;
      }
      const key = createHash("sha256").update(footprint(shape)).digest("hex");
      const previous = state.latest[key];
      try {
        const { date, id, clear, total, ndvi } = await vegetation(shape, {
          recent: true,
        });
        const current = { date, id, clear, total, ndvi };
        const check = assess(current, previous, threshold);
        const event = {
          row,
          name,
          key,
          ...check,
          threshold,
          current,
          previous,
        };
        checks.push(event);
        if (check.status !== "unchanged") state.latest[key] = current;
        if (check.status === "review decline") state.alerts.push(event);
      } catch (e) {
        failures++;
        checks.push({ row, name, key, error: (e as Error).message, previous });
      }
    }
    const completed = new Date().toISOString();
    const tmp = path + ".tmp";
    writeFileSync(
      tmp,
      JSON.stringify({ ...state, completed, checks }, null, 2),
      { mode: 0o600 },
    );
    renameSync(tmp, path);
    for (const item of checks)
      if ("status" in item && item.status === "review decline")
        console.log(JSON.stringify(item));
    console.error(
      completed,
      checks.length,
      "checks,",
      failures,
      "unavailable,",
      state.alerts.length,
      "cumulative alerts",
    );
    if (!watch && failures) process.exitCode = 2;
  } finally {
    closeSync(fd);
    unlinkSync(lock);
  }
}
async function main() {
  do {
    await run();
    if (watch) await delay(86400000);
  } while (watch);
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
