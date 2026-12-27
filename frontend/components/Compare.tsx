"use client";
import { useState } from "react";
import { compare, template } from "@/lib/comparison";
import { num, type Project } from "@/lib/projects";

export default function Compare({ parcels }: { parcels: Project[] }) {
  const [report, set] = useState<ReturnType<typeof compare>>();
  const [error, warn] = useState("");
  const [busy, wait] = useState(false);
  const real = parcels.filter((p) => p.id !== "example");
  return (
    <section className="compare">
      <h2>Check against field records</h2>
      {!real.length ? (
        <p>
          Save an analyzed boundary to compare its mapped biomass with an
          independent inventory. The built-in example is excluded.
        </p>
      ) : (
        <>
          <div className="instructions">
            <p>
              Pick one year per parcel and enter the field estimate for the same
              footprint in Mg of dry aboveground biomass per hectare. Use
              representative, independent measurements. Leave out any parcels
              you used for tuning.
            </p>
            <details>
              <summary>Match parcel names to IDs</summary>
              {real.map((p) => (
                <p key={p.id}>
                  {p.name} · <code>{p.id}</code>
                </p>
              ))}
            </details>
            <p>
              Remove unused rows. To compare another method, enter its estimate
              in column four for every row. The CSV stays in this tab.
            </p>
            <a
              href={
                "data:text/csv;charset=utf-8," +
                encodeURIComponent(template(real))
              }
              download="bull-field-check.csv"
            >
              Download parcel template ↓
            </a>
            <p>
              Have independent Sentinel-2, PALSAR-2 and combined biomass
              estimates? Use the seven-column file. Enter all three in Mg/ha for
              each matched year and boundary. Exclude raw indices and radar
              intensities.
            </p>
            <a
              href={
                "data:text/csv;charset=utf-8," +
                encodeURIComponent(template(real, true))
              }
              download="bull-sensors.csv"
            >
              Download satellite template ↓
            </a>
            <label>
              Completed comparison CSV
              <input
                type="file"
                accept=".csv"
                disabled={busy}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  e.target.value = "";
                  wait(true);
                  set(undefined);
                  warn("");
                  try {
                    if (file.size > 150000)
                      throw Error("Choose a CSV under 150 KB.");
                    set(compare(real, await file.text()));
                  } catch (err) {
                    warn((err as Error).message);
                  } finally {
                    wait(false);
                  }
                }}
              />
            </label>
            {error && <p role="alert">{error}</p>}
          </div>
          {report && (
            <div aria-live="polite">
              <h3>
                {report.pairs.length} matched{" "}
                {report.pairs.length === 1 ? "parcel" : "parcels"} · Mg/ha
              </h3>
              <p>
                Each parcel has equal weight. Positive bias means an
                overestimate. These results apply only to the submitted set.
              </p>
              <table>
                <caption>Errors against field estimates</caption>
                <thead>
                  <tr>
                    <th>Method</th>
                    <th>Bias</th>
                    <th>MAE</th>
                    <th>RMSE</th>
                  </tr>
                </thead>
                <tbody>
                  {[report.bull, report.current, ...report.sensors].map(
                    (m, i) =>
                      m && (
                        <tr key={i}>
                          <th scope="row">
                            {
                              [
                                "Bull",
                                "Current",
                                "Sentinel-2",
                                "PALSAR-2",
                                "Combined",
                              ][i]
                            }
                          </th>
                          <td>{num(m.bias, 2)}</td>
                          <td>{num(m.mae, 2)}</td>
                          <td>{num(m.rmse, 2)}</td>
                        </tr>
                      ),
                  )}
                </tbody>
              </table>
              <small>
                MAE is mean absolute error. RMSE is root mean squared error.
              </small>
              <h3>Largest differences first</h3>
              {report.pairs.map((p) => (
                <div key={p.id} className="row">
                  <span>
                    {p.name} · {p.year}
                    <small>
                      Map {num(p.value, 2)} · Field {num(p.field, 2)}
                    </small>
                  </span>
                  <b>
                    {p.delta > 0 ? "+" : ""}
                    {num(p.delta, 2)}
                  </b>
                </div>
              ))}
              <p>
                Confirm matching boundaries, survey methods and units before
                revisiting a site. A discrepancy alone cannot establish a loss.
              </p>
              <button className="dark" onClick={() => window.print()}>
                Print comparison
              </button>{" "}
              <button onClick={() => set(undefined)}>Clear results</button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
