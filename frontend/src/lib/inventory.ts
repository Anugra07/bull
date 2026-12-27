import Papa from "papaparse";
import model from "./harvest.json";
export function inventory(csv: string) {
  const { data, errors, meta } = Papa.parse<Record<string, string>>(
    csv.trim(),
    {
      header: true,
      skipEmptyLines: "greedy",
      transformHeader: (h) => h.trim().toLowerCase(),
    },
  );
  if (
    errors.length ||
    !data.length ||
    data.length > 10000 ||
    !["id", "dbh_cm", "height_m", "density_g_cm3"].every((k) =>
      meta.fields?.includes(k),
    )
  )
    throw Error("Use the CSV template with 1–10,000 complete tree rows.");
  const ids = new Set();
  const trees = data.map(({ id, dbh_cm, height_m, density_g_cm3 }, index) => {
    const d = Number(dbh_cm),
      h = Number(height_m),
      rho = Number(density_g_cm3);
    if (!id.trim() || ids.has(id.trim()))
      throw Error("Missing or repeated tree ID on row " + (index + 2) + ".");
    ids.add(id.trim());
    if (!(
      d >= 5 &&
      d <= 212 &&
      h >= 1.2 &&
      h <= 70.7 &&
      rho >= 0.09 &&
      rho <= 1.2
    ))
      throw Error(
        "Row " +
          (index + 2) +
          " is outside training ranges. Check diameter, height and density units.",
      );
    return {
      id: id.trim(),
      kg: model.scale * (rho * d * d * h) ** model.power,
    };
  });
  const largest = trees.reduce((a, b) => (a.kg >= b.kg ? a : b));
  const total = trees.reduce((a, b) => a + b.kg, 0);
  return {
    largest: { id: largest.id, share: largest.kg / total, kg: largest.kg },
    count: trees.length,
    biomass: total / 1000,
  };
}
