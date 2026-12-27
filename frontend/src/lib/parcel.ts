import type { Polygon, MultiPolygon, Position } from "geojson";
import { area } from "@turf/area";
import geo from "geographiclib-geodesic";
export function hectares(shape: Shape) {
  const parts =
    shape.type === "Polygon" ? [shape.coordinates] : shape.coordinates;
  return (
    parts.reduce(
      (sum, rings) =>
        sum +
        rings.reduce((a, ring, i) => {
          const poly = geo.Geodesic.WGS84.Polygon(false);
          for (const [lon, lat] of ring) poly.AddPoint(lat, lon);
          return (
            a + Math.abs(poly.Compute(false, true).area!) * (i === 0 ? 1 : -1)
          );
        }, 0),
      0,
    ) / 10000
  );
}
import { kinks } from "@turf/kinks";
import { booleanPointInPolygon as inside } from "@turf/boolean-point-in-polygon";
export type Shape = Polygon | MultiPolygon;
export type Point = [number, number];
export const source = "https://registry.opendata.aws/ctrees-agb-100m-global/";
export const factor = 0.47;
export const years = Array.from({ length: 10 }, (_, i) => 2016 + i);
export type Report = {
  ha: number;
  count: number;
  coverage: number;
  series: number[];
  uncertainty: number | null;
  date: string;
  cells: [number, number, number][];
};
export function readShape(raw: unknown): Shape {
  if (!raw || typeof raw !== "object" || !("type" in raw))
    throw Error("Choose a GeoJSON polygon or a KML boundary.");
  if (
    raw.type === "FeatureCollection" &&
    "features" in raw &&
    Array.isArray(raw.features)
  ) {
    if (raw.features.length !== 1)
      throw Error(
        "Import one parcel at a time. Use one Polygon or MultiPolygon feature.",
      );
    return readShape(raw.features[0]);
  }
  if (raw.type === "Feature" && "geometry" in raw)
    return readShape(raw.geometry);
  if (
    (raw.type !== "Polygon" && raw.type !== "MultiPolygon") ||
    !("coordinates" in raw) ||
    !Array.isArray(raw.coordinates)
  )
    throw Error("A polygon boundary is required.");
  const shape = raw as Shape;
  const parts =
    shape.type === "Polygon" ? [shape.coordinates] : shape.coordinates;
  const invalid = () =>
    Error(
      "Check your boundary. Use closed, non-overlapping rings in longitude, latitude order.",
    );
  let count = 0;
  if (!parts.length) throw invalid();
  for (const rings of parts) {
    if (!Array.isArray(rings) || !rings.length) throw invalid();
    for (const ring of rings) {
      if (!Array.isArray(ring) || ring.length < 4) throw invalid();
      if ((count += ring.length) > 600)
        throw Error("Simplify the boundary to 600 vertices or fewer.");
      for (const p of ring)
        if (
          !Array.isArray(p) ||
          p.length < 2 ||
          p.length > 3 ||
          !p.every(Number.isFinite) ||
          Math.abs(p[0]) > 180 ||
          Math.abs(p[1]) > 80
        )
          throw invalid();
      if (!ring[0].slice(0, 2).every((v, i) => v === ring.at(-1)![i]))
        throw invalid();
      if (
        new Set(ring.slice(1).map((p) => p.slice(0, 2).join(","))).size !==
        ring.length - 1
      )
        throw invalid();
    }
    for (const hole of rings.slice(1)) {
      if (
        !inside(hole[0], { type: "Polygon", coordinates: [rings[0]] }) ||
        rings
          .slice(1)
          .some(
            (other) =>
              other !== hole &&
              inside(hole[0], { type: "Polygon", coordinates: [other] }),
          )
      )
        throw invalid();
    }
    if (
      parts.some(
        (other) =>
          other !== rings &&
          inside(rings[0][0], { type: "Polygon", coordinates: other }),
      )
    )
      throw invalid();
  }
  if (kinks(shape).features.length) throw invalid();
  const [w, s, e, n] = bounds(shape);
  if (e - w > 0.2 || n - s > 0.2 || hectares(shape) > 10000)
    throw Error(
      "Split this boundary into parcels under 10,000 ha and 0.2° per side.",
    );
  if (hectares(shape) < 10)
    throw Error(
      "Select at least 10 hectares. Smaller sites need field measurements at this resolution.",
    );
  return shape.type === "Polygon"
    ? { type: "Polygon", coordinates: shape.coordinates }
    : { type: "MultiPolygon", coordinates: shape.coordinates };
}
export function bounds(shape: Shape): [number, number, number, number] {
  const pts =
    shape.type === "Polygon"
      ? shape.coordinates.flat()
      : shape.coordinates.flat(2);
  const x = pts.map((p) => p[0]),
    y = pts.map((p) => p[1]);
  return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)];
}
export const grid = 1125;
export function tileWindow(shape: Shape): [number, number, number, number] {
  const [w, s, e, n] = bounds(shape);
  return [
    Math.floor((w + 180) * grid),
    Math.floor((90 - n) * grid),
    Math.ceil((e + 180) * grid),
    Math.ceil((90 - s) * grid),
  ];
}
// Clip rings against each raster cell before integrating. Holes subtract from area.
function clip(r: Position[], axis: number, edge: number, side: number) {
  const out: Position[] = [];
  let a = r.at(-1);
  for (const b of r) {
    if (a && (a[axis] - edge) * (b[axis] - edge) < 0) {
      const f = (edge - a[axis]) / (b[axis] - a[axis]);
      out.push([a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1])]);
    }
    if ((b[axis] - edge) * side >= 0) out.push(b);
    a = b;
  }
  return out;
}
export function weights(shape: Shape) {
  const [left, top, right, bottom] = tileWindow(shape);
  const parts =
    shape.type === "Polygon" ? [shape.coordinates] : shape.coordinates;
  const output: { x: number; y: number; i: number; ha: number }[] = [];
  for (let y = top; y < bottom; y++) {
    const strip = parts.map((part) =>
      part.map((r) =>
        clip(clip(r, 1, 90 - y / grid, -1), 1, 90 - (y + 1) / grid, 1),
      ),
    );
    for (let x = left; x < right; x++) {
      let ha = 0;
      for (const rings of strip) {
        const clipped = rings
          .map((r) =>
            clip(clip(r, 0, x / grid - 180, 1), 0, (x + 1) / grid - 180, -1),
          )
          .map((r) => (r.length ? [...r, r[0]] : []));
        if (clipped[0].length >= 4)
          ha += area({ type: "Polygon", coordinates: clipped }) / 1e4;
      }
      if (ha > 1e-8)
        output.push({ x, y, i: (y - top) * (right - left) + x - left, ha });
    }
  }
  return output;
}
export function aggregate(
  shape: Shape,
  layers: ArrayLike<number>[],
  sem: ArrayLike<number> | null,
): Report {
  const ha = hectares(shape);
  const pixels = weights(shape);
  const footprint = area(shape) / 1e4;
  if (Math.abs(pixels.reduce((s, p) => s + p.ha, 0) / footprint - 1) > 0.002)
    throw Error("Area check failed. Simplify this boundary.");
  const valid = pixels.filter((p) =>
    layers.every((l) => Number.isFinite(l[p.i]) && l[p.i] >= 0),
  );
  const validHa = valid.reduce((s, p) => s + p.ha, 0);
  if (validHa / footprint < 0.95 || valid.length < 10)
    throw Error(
      "Too few usable pixels. Choose a larger land parcel with at least 95% coverage across all years.",
    );
  const mean = (layer: ArrayLike<number>) =>
    valid.reduce((s, p) => s + (layer[p.i] * p.ha) / 10, 0) / validHa;
  const series = layers.map(mean);
  if (!series.some((v) => v > 0))
    throw Error(
      "No woody biomass signal found. Check for water or missing coverage.",
    );
  return {
    ha,
    count: valid.length,
    coverage: Math.min(1, validHa / footprint),
    series,
    uncertainty: sem && valid.every((p) => sem[p.i] >= 0) ? mean(sem) : null,
    date: new Date().toISOString().slice(0, 10),
    cells: valid.map((p) => [p.x, p.y, layers.at(-1)![p.i] / 10]),
  };
}
// Compare one-step persistence to a three-year drift estimate, using only preceding years.
export function outlook(s: number[]) {
  const last = s.at(-1)!;
  const drift = (a: number[]) =>
    Math.max(0, a.at(-1)! + (a.at(-1)! - a.at(-4)!) / 3);
  const loss = (fn: (a: number[]) => number) =>
    s
      .slice(4)
      .reduce((sum, v, i) => sum + Math.abs(v - fn(s.slice(0, i + 4))), 0) /
    (s.length - 4);
  const flat = loss((a) => a.at(-1)!),
    trend = loss(drift);
  return { flat, trend, value: last, method: "Last observed level" };
}
// Rounded bounding rectangle of the location-checked 2021 plots, not a political boundary.
export function fieldCaution(shape: Shape) {
  const [w, s, e, n] = bounds(shape);
  return e >= 73.92 && w <= 75.46 && n >= 33.48 && s <= 34.62
    ? "Kashmir study area · Large differences between 2021 plots and map pixels. Check a local inventory before using these estimates."
    : "";
}
