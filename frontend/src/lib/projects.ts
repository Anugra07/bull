import type { Report, Shape } from "./parcel";
import { readShape, fieldCaution } from "./parcel";
import { example } from "./example";
import sample from "./sample.json";
export type Project = {
  name: string;
  shape: Shape;
  report: Report;
  id: string;
};
export const demo: Project = {
  name: "Harangi Ridge",
  shape: example,
  report: sample as Report,
  id: "example",
};
const key = "bull:screens:v2";
export function saved(): Project[] {
  const raw = localStorage.getItem(key);
  return raw ? JSON.parse(raw) : [];
}
export function persist(projects: Project[]) {
  localStorage.setItem(key, JSON.stringify(projects));
}
export function boundary(raw: string): Shape {
  if (!raw.trim().startsWith("<")) return readShape(JSON.parse(raw));
  const xml = new DOMParser().parseFromString(raw, "application/xml");
  const polygons = Array.from(xml.getElementsByTagNameNS("*", "Polygon"));
  if (!polygons.length || xml.querySelector("parsererror"))
    throw Error("No KML polygon found.");
  const parts = polygons.map((p) =>
    ["outerBoundaryIs", "innerBoundaryIs"].flatMap((tag) =>
      Array.from(p.getElementsByTagNameNS("*", tag)).map((el) => {
        const coords = el.getElementsByTagNameNS("*", "coordinates")[0]
          ?.textContent;
        if (!coords?.trim()) throw Error("KML coordinates missing.");
        return coords
          .trim()
          .split(/\s+/)
          .map((pt) =>
            pt
              .split(",")
              .slice(0, 2)
              .map((v) => (v.trim() ? Number(v) : NaN)),
          );
      }),
    ),
  );
  return readShape({ type: "MultiPolygon", coordinates: parts });
}
export function download(p: Project) {
  const { cells, ...results } = p.report;
  const payload = {
    type: "Feature",
    geometry: p.shape,
    properties: {
      name: p.name,
      fieldCaution: fieldCaution(p.shape) || undefined,
      source:
        "CTrees.org, Yang et al. (2026) doi:10.82924/7VMB-ZV66 CC BY 4.0. Area-weighted means derived by Bull. Screening only.",
      units:
        "ha, 2016–2025 Mg dry biomass/ha, mean 2025 pixel uncertainty in Mg/ha",
      carbonFraction: 0.47,
      abovegroundStock_tC: results.series.at(-1)! * 0.47 * results.ha,
      validCells: cells.length,
      ...results,
    },
  };
  const href = URL.createObjectURL(
    new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/geo+json",
    }),
  );
  const a = document.createElement("a");
  a.href = href;
  a.download = p.name.replace(/[^\p{L}0-9-]+/gu, "-") + ".geojson";
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 2000);
}
export const pilot =
  "mailto:anugragupta07@gmail.com?subject=Bull%20screening%20feedback";
export const num = (n: number, digits = 1) =>
  n.toLocaleString("en-US", {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  });
