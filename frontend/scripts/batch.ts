import { readFileSync, statSync } from "node:fs";
import { parseBatch, exportBatch } from "../src/lib/batch";
import { screen } from "../src/lib/group";
import { readLayers } from "../src/lib/ctrees";
async function main() {
  const input = process.argv[2];
  if (!input || statSync(input).size > 8000000)
    throw Error("Supply a GeoJSON file up to 8 MB.");
  const rows = parseBatch(readFileSync(input, "utf8"));
  const groups = await screen(rows, readLayers);
  const n = rows.filter((r) => r.report).length;
  console.error(
    n + " of " + rows.length + " screened in " + groups + " grid groups",
  );
  console.log(exportBatch(rows));
  if (n !== rows.length) process.exitCode = 2;
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
