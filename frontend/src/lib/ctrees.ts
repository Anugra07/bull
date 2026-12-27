import { rasterFile } from "./ranges";
import { aggregate, Shape, tileWindow, years } from "./parcel";
export async function raster(
  year: number,
  sem: boolean,
  window: number[],
  signal: AbortSignal,
) {
  const stem =
    "global_agb_100m_landsat0024_all_" +
    year +
    "_densenet_l1_agb_mosaic_100m_base_cd_ts";
  const url =
    "https://ctrees-agb-100m-global.s3.us-west-2.amazonaws.com/cogs/" +
    stem +
    (sem ? "_uncertainty_sem" : "") +
    ".tif";
  const file = await rasterFile(url, signal);
  const image = await file.getImage();
  const [x, y] = image.getOrigin(),
    [dx, dy] = image.getResolution();
  if (
    x !== -180 ||
    y !== 90 ||
    Math.abs(dx - 1 / 1125) > 1e-10 ||
    Math.abs(dy + 1 / 1125) > 1e-10 ||
    image.getSamplesPerPixel() !== 1
  )
    throw Error("Unexpected raster grid");
  return image.readRasters({ window, interleave: true, signal });
}
export async function readLayers(window: number[]) {
  const signal = AbortSignal.timeout(53000);
  const get = async (y: number, sem = false) => {
    try {
      return await raster(
        y,
        sem,
        window,
        AbortSignal.any([signal, AbortSignal.timeout(35000)]),
      );
    } catch (error) {
      if (signal.aborted) throw error;
      return raster(y, sem, window, signal);
    }
  };
  const [layers, sem] = await Promise.all([
    Promise.all(years.map((y) => get(y))),
    get(2025, true).catch(() => null),
  ]);
  return { layers, sem };
}
export async function analyze(shape: Shape) {
  const { layers, sem } = await readLayers(tileWindow(shape));
  return aggregate(shape, layers, sem);
}
