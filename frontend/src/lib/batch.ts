import Papa from "papaparse";
import {
  fieldCaution,
  readShape,
  years,
  type Shape,
  type Report,
} from "./parcel";
import { footprint } from "./portfolio";
export type Entry = {
  row: number;
  name: string;
  shape?: Shape;
  error?: string;
  report?: Omit<Report, "cells">;
};
export function parseBatch(input: string): Entry[] {
  if (new TextEncoder().encode(input).length > 8000000)
    throw Error("Keep the file under 8 MB.");
  const data = JSON.parse(input);
  if (
    data?.type !== "FeatureCollection" ||
    !Array.isArray(data.features) ||
    !data.features.length ||
    data.features.length > 500
  )
    throw Error("Choose a GeoJSON FeatureCollection with 1–500 parcels.");
  const seen = new Set<string>();
  return data.features.map((f: GeoJSON.Feature, i: number) => {
    const row = i + 1,
      name = String(f?.properties?.name ?? f?.id ?? "Parcel " + row)
        .trim()
        .slice(0, 90);
    try {
      if (f?.type !== "Feature") throw Error("Invalid feature.");
      const shape = readShape(f);
      const id = footprint(shape);
      if (seen.has(id)) throw Error("Duplicate boundary.");
      seen.add(id);
      return { row, name, shape };
    } catch (e) {
      return { row, name, error: (e as Error).message };
    }
  });
}
export function summary(r: Report) {
  const { ha, count, coverage, series, uncertainty, date } = r;
  return { ha, count, coverage, series, uncertainty, date };
}
export function exportBatch(rows: Entry[]) {
  return Papa.unparse(
    [
      [
        "row",
        "name",
        "status",
        "area_ha",
        "coverage_fraction",
        "valid_cells",
        "mean_pixel_sem_2025_mg_ha",
        ...years.map((y) => "agb_" + y + "_mg_ha"),
        "change_2024_2025_mg_ha",
        "accessed",
        "source",
        "field_caution",
      ],
      ...rows.map(({ row, name, shape, error, report: r }) => [
        row,
        name,
        error ?? (r ? "ok" : "pending"),
        r?.ha,
        r?.coverage,
        r?.count,
        r?.uncertainty,
        ...(r?.series ?? years.map(() => null)),
        r ? r.series[9] - r.series[8] : null,
        r?.date,
        r
          ? "Bull area-weighted CTrees · Yang et al. 2026 · doi.org/10.82924/7VMB-ZV66 · CC BY 4.0"
          : "",
        shape ? fieldCaution(shape) : "",
      ]),
    ],
    { escapeFormulae: /^[\s]*[=+@\-\t\r]/ },
  );
}
