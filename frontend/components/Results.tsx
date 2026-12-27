"use client";
import { useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Trees,
  Scan,
  Info,
  ChevronRight,
  ChartLine,
  Leaf,
  Printer,
} from "lucide-react";
import { fieldCaution, factor, Report, years, outlook } from "@/lib/parcel";
import { num } from "@/lib/projects";
import { inventory } from "@/lib/inventory";
import { Greenness, Scenario } from "./Checks";
import type { Shape } from "@/lib/parcel";
import History from "./History";
import Link from "next/link";
function Chart({ s }: { s: number[] }) {
  const [active, select] = useState(9);
  const lo = Math.floor(Math.min(...s)) - 1,
    hi = Math.ceil(Math.max(...s)) + 1;
  const x = (i: number) => 14 + i * 40,
    y = (v: number) => 8 + (90 * (hi - v)) / (hi - lo);
  const path = s.map((v, i) => (i ? "L" : "M") + x(i) + " " + y(v)).join(" ");
  return (
    <div className="plot">
      <div className="between">
        <h2>Biomass history</h2>
        <small aria-live="polite">
          <b>{years[active]}</b> · {num(s[active])} Mg/ha
        </small>
      </div>
      <div className="graph">
        <svg viewBox="0 0 388 110" aria-hidden>
          <defs>
            <linearGradient id="g" x2="0" y2="1">
              <stop stopColor="#85c892" stopOpacity=".52" />
              <stop offset="1" stopColor="#b6dd90" stopOpacity=".04" />
            </linearGradient>
          </defs>
          {[8, 38, 68, 98].map((v) => (
            <path
              key={v}
              d={"M14 " + v + "H374"}
              stroke="#dae4dd"
              strokeDasharray="3 3"
            />
          ))}
          <path d={path + "V105H14Z"} fill="url(#g)" />
          <path
            d={path}
            fill="none"
            stroke="#217956"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {s.map((v, i) => (
            <circle
              key={i}
              cx={x(i)}
              cy={y(v)}
              r={active === i ? 5 : 3}
              fill={active === i ? "#1b624e" : "white"}
              stroke={active === i ? "#bcf191" : "#217956"}
              strokeWidth={active === i ? 3 : 1.7}
            />
          ))}
        </svg>
        {s.map((v, i) => (
          <button
            key={i}
            style={{ left: (x(i) / 388) * 100 + "%" }}
            aria-label={years[i] + ", " + num(v) + " megagrams per hectare"}
            onFocus={() => select(i)}
            onMouseEnter={() => select(i)}
            onClick={() => select(i)}
          >
            {[0, 3, 6, 9].includes(i) ? years[i] : ""}
          </button>
        ))}
      </div>
    </div>
  );
}
function Field({ r }: { r: Report }) {
  const [file, set] = useState<ReturnType<typeof inventory>>();
  const [error, warn] = useState("");
  const [size, resize] = useState("");
  const [soil, change] = useState(["", "", "", "0"]);
  const [c, bd, depth, stones] = soil.map(Number);
  return (
    <div className="detail">
      <h2>Check a field inventory</h2>
      <p>
        Have an independent estimate for the parcel? Save the boundary and
        compare by year in <Link href="/saved">My parcels</Link>.
      </p>
      <p>
        Upload measured tropical trees from one plot. Use one row per tree and
        replace both example rows. The CSV stays in this browser.
      </p>
      <a download href="/inventory-template.csv">
        Download CSV template ↓
      </a>
      <label>
        Plot area in hectares
        <input
          type="number"
          min={0.001}
          step="any"
          value={size}
          onChange={(e) => resize(e.target.value)}
          placeholder="e.g. 0.25"
        />
      </label>
      <label>
        Tree inventory
        <input
          type="file"
          accept=".csv"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            set(undefined);
            warn("");
            if (!f) return;
            try {
              if (f.size > 1500000) throw Error("Use a CSV under 1.5 MB.");
              set(inventory(await f.text()));
            } catch (err) {
              warn((err as Error).message);
            }
          }}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      {file && (
        <div className="note">
          <div style={{ overflowWrap: "anywhere", minWidth: 0 }}>
            {file.count} {file.count === 1 ? "tree" : "trees"} ·{" "}
            {num(file.biomass, 3)} Mg dry biomass
            {+size >= 0.001 && +size <= r.ha ? (
              <p>
                <b>{num(file.biomass / +size)} Mg/ha</b> on this plot vs{" "}
                {num(r.series[9])} Mg/ha across the parcel. Differences in date
                and sampling area matter. No automatic extrapolation.
              </p>
            ) : (
              <p>
                Enter a plot size from 0.001 to {num(r.ha, 3)} ha to compare.
              </p>
            )}
            <p>
              <b>Check tree {file.largest.id}</b> ·{" "}
              {num(file.largest.share * 100)}% of estimated mass. Recheck its
              diameter, height and wood density first. A single large stem can
              dominate the estimate.
            </p>
          </div>
        </div>
      )}
      <details>
        <summary>Calculate soil carbon from a core</summary>
        {[
          "Organic carbon (g/kg)",
          "Fine earth bulk density (g/cm³)",
          "Layer thickness (cm)",
          "Coarse fragments by volume (%)",
        ].map((text, i) => (
          <label key={text}>
            {text}
            <input
              type="number"
              min={0}
              value={soil[i]}
              onChange={(e) =>
                change(soil.map((v, k) => (k === i ? e.target.value : v)))
              }
            />
          </label>
        ))}
        {soil.every(Boolean) &&
          (c >= 0 &&
          c <= 1000 &&
          bd > 0 &&
          bd <= 2.65 &&
          depth > 0 &&
          depth <= 200 &&
          stones >= 0 &&
          stones < 100 ? (
            <p>
              {num(0.1 * c * bd * depth * (1 - stones / 100))} tC/ha in this
              layer only.
            </p>
          ) : (
            <p role="alert">Check values and units. Maximum depth is 200 cm.</p>
          ))}
      </details>
      <p>Field inputs are temporary and excluded from parcel exports.</p>
    </div>
  );
}
export default function Results({
  report: r,
  shape,
}: {
  report: Report;
  shape: Shape;
}) {
  const [tab, set] = useState(0);
  const last = r.series[9],
    forecast = outlook(r.series);
  const caution = fieldCaution(shape);
  const delta = r.series[0] ? (last / r.series[0] - 1) * 100 : null;
  return (
    <>
      <div className="tabs">
        {["Overview", "Forecast", "Field data"].map((t, i) => (
          <button key={t} onClick={() => set(i)} aria-pressed={tab === i}>
            {t}
          </button>
        ))}
      </div>
      {caution && (
        <div className="note caution">
          <Info />
          <div>
            {caution} <Link href="/evidence">Review the evidence</Link>
          </div>
        </div>
      )}
      <div className={tab === 0 ? "" : "onlyPrint"}>
        <div className="stock">
          <div className="between">
            <span>
              <Leaf /> Aboveground carbon
            </span>
            <small>2025</small>
          </div>
          <div className="amount">
            {num(last * factor * r.ha, 0)} <span>tC</span>
          </div>
          {delta !== null && (
            <div className="change">
              {delta < 0 ? <ArrowDownRight /> : <ArrowUpRight />}
              {num(Math.abs(delta))}%{" "}
              {delta === 0 ? "change" : delta < 0 ? "decrease" : "increase"}{" "}
              since 2016
            </div>
          )}
          <div className="metrics">
            <div>
              <small>
                <Scan /> Parcel area
              </small>
              <strong>
                {num(r.ha)} <span>ha</span>
              </strong>
            </div>
            <div>
              <small>
                <Trees /> Dry biomass
              </small>
              <strong>
                {num(last)} <span>Mg/ha</span>
              </strong>
            </div>
          </div>
        </div>
        <Chart s={r.series} />
        <div className="note">
          <Info />
          <div>
            <b>How precise is this?</b>
            <p>
              {r.uncertainty === null
                ? "Pixel uncertainty unavailable."
                : "Mean pixel uncertainty is " +
                  num(r.uncertainty) +
                  " Mg/ha."}{" "}
              Map estimates can differ sharply from field plots. Check local
              inventories before acting.{" "}
              <Link href="/evidence">See field results</Link>
            </p>
          </div>
        </div>
        <Greenness shape={shape} />
        <History shape={shape} />
      </div>
      <div className={tab === 1 ? "detail" : "detail onlyPrint"}>
        <h2>2026 biomass outlook</h2>
        <div className="amount">
          {num(forecast.value)} <span>Mg/ha</span>
        </div>
        <p>
          {forecast.method} is our reference. It beat the alternatives across 22
          test areas. This assumes no change and cannot anticipate new
          disturbances.
        </p>
        <h2>
          <ChartLine /> Testing against earlier maps
        </h2>
        <p>
          For each year from 2020 to 2025, we predicted that year using only
          earlier map values. The figures below are mean absolute errors for
          this parcel.
        </p>
        <div className="row">
          Last observed level <b>{num(forecast.flat, 2)} Mg/ha</b>
        </div>
        <div className="row">
          Three-year drift <b>{num(forecast.trend, 2)} Mg/ha</b>
        </div>
        <p>
          Six comparisons against the same reconstructed map series describe how
          each rule performed locally. They cannot establish field accuracy or
          guarantee future results.
        </p>
        <div className="note">
          No estimate of additionality, future credits or avoided emissions. A
          long-term projection requires a defensible project baseline.
        </div>
        <Link href="/evidence">Regional accuracy and uncertainty →</Link>
        <Scenario ha={r.ha} />
      </div>
      {tab === 2 && <Field r={r} />}
      <div className="source">
        <span>
          CTrees · 100 m · {r.count.toLocaleString("en-US")} cells ·{" "}
          {num(r.coverage * 100)}% coverage
        </span>
        <Link href="/guide">
          Method <ChevronRight />
        </Link>
      </div>
      <div className="source">
        <span>Map data accessed {r.date} · Screening only</span>
        <button onClick={() => window.print()}>
          <Printer /> Print report
        </button>
      </div>
      <div className="onlyPrint">
        Yang et al., CTrees 2026 · doi.org/10.82924/7VMB-ZV66 · CC BY 4.0 ·
        Area-weighted by Bull · Dry biomass × 0.47 × hectares. No credit
        verification.
      </div>
    </>
  );
}
