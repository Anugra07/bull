import { example } from "../src/lib/example";
import { analyze } from "../src/lib/ctrees";
import { readShape, outlook } from "../src/lib/parcel";
import { writeFileSync } from "node:fs";
analyze(readShape(example)).then((data) => {
  console.log({ ...data, cells: data.cells.length }, outlook(data.series));
  writeFileSync("src/lib/sample.json", JSON.stringify(data));
});
