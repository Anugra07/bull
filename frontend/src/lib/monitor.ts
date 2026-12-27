import type { Vegetation } from "./vegetation";
export type Observation = Omit<Vegetation, "image">;
export function assess(
  next: Observation,
  previous?: Observation,
  threshold = 0.12,
) {
  if (!Number.isFinite(threshold) || threshold <= 0 || threshold > 2)
    throw Error("Invalid NDVI threshold.");
  for (const scene of previous ? [next, previous] : [next]) {
    if (
      !Number.isFinite(scene.ndvi) ||
      Math.abs(scene.ndvi) > 1 ||
      !(
        scene.total > 0 &&
        scene.clear <= scene.total &&
        scene.clear / scene.total >= 0.7
      ) ||
      !Number.isFinite(Date.parse(scene.date))
    )
      throw Error("Invalid scene.");
  }
  if (!previous) return { status: "baseline" } as const;
  if (next.date <= previous.date) return { status: "unchanged" } as const;
  const days = (Date.parse(next.date) - Date.parse(previous.date)) / 86400000;
  if (days > 60) return { status: "reset after gap", days } as const;
  const difference = next.ndvi - previous.ndvi;
  return {
    status: difference <= -threshold ? "review decline" : "observed",
    days,
    difference,
  } as const;
}
