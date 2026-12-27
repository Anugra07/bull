// Exploratory one-step forecasts, in dry Mg/ha. Fit on earlier maps only.
export type Site = { x: number; y: number; series: number[] };
export function band({ x, y }: Pick<Site, "x" | "y">) {
  if (x < 68 || x > 98 || y < 8 || y > 34) return null;
  return y < 16 ? "south" : "north";
}
const average = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;
export function fit(train: Site[]) {
  if (train.length < 3) throw Error("Insufficient sites");
  const changes = train.flatMap(({ series }) =>
    series.slice(1, 7).map((v, i) => v - series[i]),
  );
  const annual = average(changes);
  return { annual, predict: (last: number) => Math.max(0, last + annual) };
}
export function evaluate(train: Site[], test: Site[]) {
  return (["south", "north"] as const).map((region) => {
    const input = train.filter((p) => band(p) === region);
    const holdout = test.filter((p) => band(p) === region);
    if (
      !holdout.length ||
      holdout.some((p) =>
        train.some(
          (q) => Math.abs(q.x - p.x) < 0.02 && Math.abs(q.y - p.y) < 0.02,
        ),
      )
    )
      throw Error("Empty or overlapping evaluation");
    const model = fit(input);
    function score(predict: (last: number) => number) {
      const perSite = holdout.map(({ series }) =>
        [7, 8, 9].map((i) => predict(series[i - 1]) - series[i]),
      );
      const errors = perSite.flat();
      const siteErrors = perSite.map((row) => average(row.map(Math.abs)));
      return {
        mae: average(errors.map(Math.abs)),
        rmse: Math.sqrt(average(errors.map((x) => x * x))),
        bias: average(errors),
        minSite: Math.min(...siteErrors),
        maxSite: Math.max(...siteErrors),
      };
    }
    return {
      region,
      training: input.length,
      sites: holdout.length,
      annual: model.annual,
      regional: score(model.predict),
      persistence: score((x) => x),
    };
  });
}
