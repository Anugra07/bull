import { aggregate, tileWindow } from "./parcel";
import { type Entry, summary } from "./batch";
type Box = ReturnType<typeof tileWindow>;
type Grid = { layers: ArrayLike<number>[]; sem: ArrayLike<number> | null };
export async function screen(
  rows: Entry[],
  load: (window: Box) => Promise<Grid>,
) {
  // Group nearby features. Each is clipped independently on its own native grid.
  const groups: { box: Box; members: Entry[] }[] = [];
  for (const entry of rows) {
    if (!entry.shape) continue;
    const [l, t, r, b] = tileWindow(entry.shape);
    const group = groups.find(
      ({ box: [x, y, u, v] }) =>
        Math.max(u, r) - Math.min(x, l) <= 228 &&
        Math.max(v, b) - Math.min(y, t) <= 228,
    );
    if (!group) {
      groups.push({ box: [l, t, r, b], members: [entry] });
      continue;
    }
    const [x, y, u, v] = group.box;
    group.box = [
      Math.min(l, x),
      Math.min(t, y),
      Math.max(r, u),
      Math.max(b, v),
    ];
    group.members.push(entry);
  }
  for (const { box, members } of groups) {
    let grid: Grid;
    try {
      grid = await load(box);
    } catch {
      for (const e of members) e.error = "Source unavailable. Retry.";
      continue;
    }
    for (const e of members) {
      try {
        const [l, t, r, b] = tileWindow(e.shape!);
        const slice = (values: ArrayLike<number>) => {
          const out = new Float64Array((r - l) * (b - t));
          for (let y = t; y < b; y++)
            for (let x = l; x < r; x++)
              out[(y - t) * (r - l) + x - l] =
                values[(y - box[1]) * (box[2] - box[0]) + x - box[0]];
          return out;
        };
        e.report = summary(
          aggregate(
            e.shape!,
            grid.layers.map(slice),
            grid.sem ? slice(grid.sem) : null,
          ),
        );
      } catch (err) {
        e.error = (err as Error).message;
      }
    }
  }
  return groups.length;
}
