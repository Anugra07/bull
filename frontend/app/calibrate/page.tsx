"use client";
import { useState } from "react";
import Link from "next/link";
import { calibrate, calibrationHeader, exportCheck } from "@/lib/calibration";
import { num } from "@/lib/projects";

export default function Calibrate() {
  const [report, set] = useState<ReturnType<typeof calibrate>>(),
    [error, warn] = useState(""),
    [busy, wait] = useState(false),
    [sample, mark] = useState(false);
  async function run(file?: File) {
    wait(true);
    set(undefined);
    warn("");
    mark(!file);
    try {
      if (file && file.size > 250000)
        throw Error("Keep the file under 250 KB.");
      const csv = file
        ? await file.text()
        : await fetch("/kashmir-2021.csv").then((r) => {
            if (!r.ok) throw Error("Example unavailable.");
            return r.text();
          });
      set(calibrate(csv));
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  function save() {
    if (!report) return;
    const a = document.createElement("a");
    const url = URL.createObjectURL(
      new Blob([exportCheck(report)], { type: "text/csv;charset=utf-8" }),
    );
    a.href = url;
    a.download = "bull-calibration-" + report.year + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  return (
    <article className="evidence tune">
      <small className="tag">Local calibration · Research</small>
      <h1>Can field data improve your map?</h1>
      <p>
        Hold out one geographic zone at a time. Bull fits a line from map values
        to field biomass using the remaining zones, then tests it on the zone it
        left out. Your data stays in this tab. Saved stocks stay unchanged.
      </p>
      <div className="tuneActions">
        <button className="dark" disabled={busy} onClick={() => run()}>
          Run Kashmir benchmark
        </button>
        <a href="/kashmir-2021.csv" download>
          Example data
        </a>
      </div>
      <p>
        <small>
          2021 · 248 location-checked plots · Derived from{" "}
          <a href="https://zenodo.org/records/14329733">Rashid and Kashani</a>{" "}
          and{" "}
          <a href="https://registry.opendata.aws/ctrees-agb-100m-global/">
            Yang et al., CTrees
          </a>{" "}
          · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>
          . <Link href="/evidence">See limitations</Link>.
        </small>
      </p>
      <details>
        <summary>Use your own field records</summary>
        <p>
          Choose one landscape and one year from 2016–25. Include 20 or more
          independent, non-overlapping surveyed parcels across at least five
          geographic zones with two or more records each. Group nearby parcels
          together before viewing errors. Use representative field measurements
          and map values for the same footprints in dry Mg/ha.
        </p>
        <p>
          Enter a unique parcel ID and zone. Copy mapped biomass for that year
          from the <Link href="/batch">batch CSV</Link>. Leave field biomass
          blank only for additional parcels to screen. Limit the file to 500
          rows.
        </p>
        <a
          download="bull-calibration.csv"
          href={
            "data:text/csv;charset=utf-8," +
            encodeURIComponent(calibrationHeader + "\n")
          }
        >
          Download blank template
        </a>
        <label>
          Calibration CSV
          <input
            type="file"
            accept=".csv"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void run(file);
              e.target.value = "";
            }}
          />
        </label>
      </details>
      {error && <p role="alert">{error}</p>}
      {busy && <p role="status">Checking zones…</p>}
      {report && (
        <div aria-live="polite" className="outcome">
          <h2>{sample ? "Kashmir benchmark" : "Your field check"}</h2>
          <div className="batchStatus">
            <small>
              {report.year} · {report.tests.length} measured rows ·{" "}
              {report.folds.length} zones
            </small>
            <div className="amount">
              {num(report.overall.local.mae, 2)} Mg/ha
            </div>
            Mean absolute error after calibration. The local fit beat both
            alternatives in {report.wins} of {report.folds.length} zones.
          </div>
          <table>
            <caption>Held-out errors · Mg/ha</caption>
            <thead>
              <tr>
                <th>Method</th>
                <th>MAE</th>
                <th>RMSE</th>
                <th>Bias</th>
              </tr>
            </thead>
            <tbody>
              {(
                [
                  ["Raw map", report.overall.raw],
                  ["Training mean", report.overall.baseline],
                  ["Calibrated", report.overall.local],
                ] as const
              ).map(([label, m]) => (
                <tr key={label}>
                  <th scope="row">
                    {label}
                    <span className="errorScale" aria-hidden="true">
                      <i
                        data-map={label === "Raw map" || undefined}
                        style={{
                          width:
                            (100 * m.mae) /
                              Math.max(
                                0.001,
                                report.overall.raw.mae,
                                report.overall.local.mae,
                                report.overall.baseline.mae,
                              ) +
                            "%",
                        }}
                      />
                    </span>
                  </th>
                  <td>{num(m.mae, 2)}</td>
                  <td>{num(m.rmse, 2)}</td>
                  <td>{num(m.bias, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <h3>
            {report.eligible
              ? "Eligible for exploratory screening"
              : "Correction withheld for new parcels"}
          </h3>
          <p>
            To screen new rows, a positive slope fit must reduce mean absolute
            error by over 5% and lower root mean squared error against both
            alternatives. It must win on absolute error in at least two thirds
            of zones. These pilot rules cannot establish field accuracy.
          </p>
          {report.projections.length > 0 && (
            <>
              <p>
                Exploratory results use the full training set. Bull withholds
                results outside the observed range or in zones without a local
                win.
              </p>
              {report.projections.map((r) => (
                <div key={r.id} className="row">
                  <span>{r.id}</span>
                  <b>
                    {r.estimate === null
                      ? "Withheld"
                      : num(r.estimate, 2) + " Mg/ha"}
                  </b>
                </div>
              ))}
            </>
          )}
          <details>
            <summary>See errors by zone</summary>
            <table>
              <caption>Mean absolute error · Mg/ha</caption>
              <thead>
                <tr>
                  <th>Zone</th>
                  <th>Rows</th>
                  <th>Map</th>
                  <th>Mean</th>
                  <th>Fit</th>
                </tr>
              </thead>
              <tbody>
                {report.folds.map((r) => (
                  <tr key={r.zone}>
                    <th scope="row">{r.zone}</th>
                    <td>{r.n}</td>
                    <td>{num(r.raw.mae, 1)}</td>
                    <td>{num(r.baseline.mae, 1)}</td>
                    <td>{num(r.local.mae, 1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
          <div className="tuneActions">
            <button className="dark" onClick={save}>
              Export held-out predictions
            </button>
            <button onClick={() => set(undefined)}>Clear results</button>
          </div>
        </div>
      )}
    </article>
  );
}
