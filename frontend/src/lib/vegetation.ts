import { rasterFile } from "./ranges";
import proj4 from "proj4";
import { booleanPointInPolygon } from "@turf/boolean-point-in-polygon";
import { bounds, Shape } from "./parcel";

export type Vegetation = {
  id: string;
  date: string;
  ndvi: number;
  clear: number;
  total: number;
  image: { width: number; height: number; pixels: string };
};
type Item = {
  id: string;
  properties: {
    "eo:cloud_cover": number;
    "proj:epsg": number;
    "earthsearch:boa_offset_applied": boolean;
    datetime: string;
  };
  assets: Record<string, { href: string }>;
};
export function ndvi(red: number, nir: number) {
  return red > 0 && nir > 0 ? (nir - red) / (nir + red) : null;
}
// Independent greenness check. No optical index is substituted for biomass.
export type Period = { year: number; quarter: number } | { recent: true };
export function interval(period: Period, now = new Date()) {
  if ("recent" in period)
    return (
      new Date(+now - 45 * 86400000).toISOString() + "/" + now.toISOString()
    );
  const { year, quarter } = period;
  if (
    !Number.isInteger(year) ||
    year < 2018 ||
    year > now.getUTCFullYear() ||
    !Number.isInteger(quarter) ||
    quarter < 0 ||
    quarter > 4
  )
    throw Error("Choose a valid year and quarter.");
  const start = (quarter ? quarter - 1 : 0) * 3;
  return (
    new Date(Date.UTC(year, start, 1)).toISOString().slice(0, 10) +
    "T00:00:00Z/" +
    new Date(Date.UTC(year, quarter ? quarter * 3 : 12, 0))
      .toISOString()
      .slice(0, 10) +
    "T23:59:59Z"
  );
}
export async function vegetation(
  shape: Shape,
  period: Period = { year: 2025, quarter: 0 },
): Promise<Vegetation> {
  const signal = AbortSignal.timeout("recent" in period ? 150000 : 51000);
  try {
    return await queryScene(
      shape,
      period,
      AbortSignal.any([
        signal,
        AbortSignal.timeout("recent" in period ? 85000 : 36000),
      ]),
    );
  } catch (e) {
    if (e instanceof Error && e.message.startsWith("No clear")) throw e;
    if (signal.aborted) throw e;
    return queryScene(shape, period, signal);
  }
}
async function queryScene(
  shape: Shape,
  period: Period,
  signal: AbortSignal,
): Promise<Vegetation> {
  const query = new URLSearchParams({
    collections: "sentinel-2-l2a",
    bbox: bounds(shape).join(","),
    datetime: interval(period),
    limit: "50",
    query: JSON.stringify({ "eo:cloud_cover": { lt: 10 } }),
  });
  const res = await fetch(
    "https://earth-search.aws.element84.com/v1/search?" + query,
    { signal, cache: "no-store" },
  );
  if (!res.ok) throw Error("STAC unavailable");
  const { features }: { features: Item[] } = await res.json();
  const scene = features
    .filter(
      (i) =>
        i.properties["earthsearch:boa_offset_applied"] === true &&
        /^32[67]\d\d$/.test(String(i.properties["proj:epsg"])),
    )
    .sort((a, b) =>
      "recent" in period
        ? Date.parse(b.properties.datetime) - Date.parse(a.properties.datetime)
        : a.properties["eo:cloud_cover"] - b.properties["eo:cloud_cover"],
    )[0];
  if (!scene) throw Error("No clear single scene found for this parcel.");
  const epsg = scene.properties["proj:epsg"];
  const crs =
    "+proj=utm +zone=" +
    (epsg % 100) +
    (epsg >= 32700 ? " +south" : "") +
    " +datum=WGS84 +units=m";
  const transform = proj4("EPSG:4326", crs);
  const project = (ring: number[][]) =>
    ring.map((p) => transform.forward([p[0], p[1]]));
  const projected: Shape =
    shape.type === "Polygon"
      ? { type: "Polygon", coordinates: shape.coordinates.map(project) }
      : {
          type: "MultiPolygon",
          coordinates: shape.coordinates.map((r) => r.map(project)),
        };
  const [west, south, east, north] = bounds(projected);
  async function image(band: string, step: number) {
    const url = scene.assets[band].href;
    if (
      !/^https:\/\/sentinel-cogs\.s3\.us-west-2\.amazonaws\.com\/sentinel-s2-l2a-cogs\/[a-zA-Z0-9/_-]+\/(B04|B08|SCL)\.tif$/.test(
        url,
      )
    )
      throw Error("Unexpected scene");
    const tif = await rasterFile(url, signal);
    const img = await tif.getImage();
    const [x, y] = img.getOrigin(),
      [dx, dy] = img.getResolution();
    if (dx !== step || dy !== -step) throw Error("Unexpected grid");
    return { img, x, y };
  }
  const [mask, red, nir] = await Promise.all([
    image("scl", 20),
    image("red", 10),
    image("nir", 10),
  ]);
  if (
    red.x !== mask.x ||
    nir.x !== mask.x ||
    red.y !== mask.y ||
    nir.y !== mask.y
  )
    throw Error("Band misalignment");
  const x = Math.floor((west - mask.x) / 20),
    y = Math.floor((mask.y - north) / 20);
  const right = Math.ceil((east - mask.x) / 20),
    bottom = Math.ceil((mask.y - south) / 20);
  if (
    x < 0 ||
    y < 0 ||
    right > mask.img.getWidth() ||
    bottom > mask.img.getHeight()
  )
    throw Error(
      "No clear single scene covers this boundary. Try a smaller parcel.",
    );
  const w = right - x,
    h = bottom - y;
  if (w * h > 500000)
    throw Error(
      "No clear single scene check available for this extent. Try a smaller parcel.",
    );
  const read = (b: typeof mask, k: number) =>
    b.img.readRasters({
      window: [x * k, y * k, right * k, bottom * k],
      interleave: true,
      signal,
    });
  const [s, r, n] = await Promise.all([
    read(mask, 1),
    read(red, 2),
    read(nir, 2),
  ]);
  // 0 is masked. Codes 1..255 cover NDVI -1..1. Summary uses unquantized values.
  const pixels = Buffer.alloc(w * h);
  let total = 0,
    clear = 0,
    sum = 0;
  for (let row = 0; row < h; row++)
    for (let col = 0; col < w; col++) {
      if (
        !booleanPointInPolygon(
          [mask.x + (x + col + 0.5) * 20, mask.y - (y + row + 0.5) * 20],
          projected,
        )
      )
        continue;
      total++;
      const label = s[row * w + col];
      if (label !== 4 && label !== 5) continue;
      const i = row * 4 * w + col * 2;
      let redSum = 0,
        nirSum = 0;
      for (const a of [i, i + 1, i + 2 * w, i + 2 * w + 1]) {
        redSum += r[a];
        nirSum += n[a];
      }
      const value = ndvi(redSum, nirSum);
      if (value !== null) {
        pixels[row * w + col] = 1 + Math.round((1 + value) * 127);
        sum += value;
        clear++;
      }
    }
  if (!total || clear / total < 0.7)
    throw Error(
      "No clear land signal over 70% of this parcel in the selected scene.",
    );
  return {
    id: scene.id,
    date: scene.properties.datetime.slice(0, 10),
    clear,
    total,
    ndvi: sum / clear,
    image: { width: w, height: h, pixels: pixels.toString("base64") },
  };
}
