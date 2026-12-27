import type { Shape } from "./parcel";
import type { Project } from "./projects";

// Normalize order only. Do not round coordinates or merge neighbouring parcels.
export function footprint(shape: Shape) {
  const parts =
    shape.type === "Polygon" ? [shape.coordinates] : shape.coordinates;
  return JSON.stringify(
    parts
      .map((rings) => {
        const keys = rings.map((r) => {
          const vs = r.slice(0, -1).map(([x, y]) => JSON.stringify([x, y]));
          const start = vs.indexOf([...vs].sort()[0]);
          const rotated = [...vs.slice(start), ...vs.slice(0, start)];
          return [
            rotated.join(";"),
            [rotated[0], ...rotated.slice(1).reverse()].join(";"),
          ].sort()[0];
        });
        return JSON.stringify([keys[0], ...keys.slice(1).sort()]);
      })
      .sort(),
  );
}

export function portfolio(list: Project[], year: number) {
  const seen = new Set<string>();
  return list
    .filter((p) => {
      if (p.id === "example") return false;
      const key = footprint(p.shape);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((p) => {
      const s = p.report.series;
      const change = s[9] - s[year - 2016];
      return { p, change };
    })
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
}
