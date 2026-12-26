"use client";
import { useState } from "react";
import { Satellite, LoaderCircle } from "lucide-react";
import { num } from "@/lib/projects";
import type { Shape } from "@/lib/parcel";
import type { Vegetation } from "@/lib/vegetation";
export function Greenness({ shape }: { shape: Shape }) {
  const [data, set] = useState<Vegetation>(),
    [busy, wait] = useState(false),
    [error, warn] = useState("");
  async function check() {
    wait(true);
    warn("");
    try {
      const res = await fetch("/api/analyze?layer=vegetation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(shape),
        signal: AbortSignal.timeout(60000),
      });
      if (!res.headers.get("content-type")?.includes("application/json"))
        throw Error("Scene unavailable. Try again later.");
      const json = await res.json();
      if (!res.ok) throw Error(json.error);
      set(json);
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="ndvi">
      <h2>Vegetation check</h2>
      <p>
        Check greenness in one 2025 Sentinel-2 scene. This sends the bounding
        box to Earth Search. NDVI does not change the carbon estimate.
      </p>
      {data ? (
        <>
          <div className="row">
            {data.date} <b>NDVI {num(data.ndvi, 3)}</b>
          </div>
          <small>
            {num((data.clear / data.total) * 100)}% clear land · {data.id}
          </small>
        </>
      ) : (
        <button onClick={check} disabled={busy}>
          {busy ? <LoaderCircle className="spin" /> : <Satellite />}
          {busy ? "Reading Sentinel-2…" : "Check vegetation"}
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
export function Scenario({ ha }: { ha: number }) {
  const [project, setProject] = useState(""),
    [base, setBase] = useState(""),
    [risk, setRisk] = useState("0"),
    [years, setYears] = useState("20");
  const valid =
    [project, base, risk, years].every(
      (v) => v.trim() !== "" && Number.isFinite(+v),
    ) &&
    +risk >= 0 &&
    +risk <= 100 &&
    +years >= 1 &&
    +years <= 20 &&
    Number.isInteger(+years) &&
    +base >= 0 &&
    +project >= 0;
  const delta = ha * (+project * (1 - +risk / 100) - +base) * +years;
  return (
    <details>
      <summary>Compare your own growth assumptions</summary>
      <p>
        Use independently sourced annual removal rates in tCO₂/ha/year. This
        simple sensitivity test assumes constant rates. It excludes leakage and
        project emissions.
      </p>
      <label>
        Project rate
        <input
          type="number"
          min="0"
          value={project}
          onChange={(e) => setProject(e.target.value)}
        />
      </label>
      <label>
        Without-project rate
        <input
          type="number"
          min="0"
          value={base}
          onChange={(e) => setBase(e.target.value)}
        />
      </label>
      <label>
        Reduction to project rate for risks (%)
        <input
          type="number"
          min="0"
          max="100"
          value={risk}
          onChange={(e) => setRisk(e.target.value)}
        />
      </label>
      <label>
        Years (1–20)
        <input
          type="number"
          min="1"
          max="20"
          value={years}
          onChange={(e) => setYears(e.target.value)}
        />
      </label>
      {valid && Number.isFinite(delta) ? (
        <p>
          <b>{num(delta)} tCO₂</b> difference over {years} years under your
          inputs. No credit eligibility implied.
        </p>
      ) : (
        <p>
          Enter two nonnegative rates, a risk reduction from 0 to 100% and whole
          years.
        </p>
      )}
    </details>
  );
}
