"use client";
import { useState, useRef, useEffect } from "react";
import { num } from "@/lib/projects";
import type { Shape } from "@/lib/parcel";
import type { Vegetation } from "@/lib/vegetation";

function Scene({ data }: { data: Vegetation }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const { width, height, pixels } = data.image;
    const raster = ctx.createImageData(width, height);
    const bytes = atob(pixels);
    for (let i = 0; i < bytes.length; i++) {
      const code = bytes.charCodeAt(i);
      if (!code) continue;
      const t = Math.max(0, (code - 128) / 127);
      raster.data.set([241 - 235 * t, 194 - 121 * t, 103 - 50 * t, 255], 4 * i);
    }
    ctx.putImageData(raster, 0, 0);
  }, [data]);
  return (
    <div>
      <canvas
        ref={canvas}
        width={data.image.width}
        height={data.image.height}
        role="img"
        aria-label={"Vegetation index on " + data.date}
      />
      <b>{data.date}</b>
      <div>NDVI {num(data.ndvi, 3)}</div>
      <small>{num((100 * data.clear) / data.total)}% clear land</small>
    </div>
  );
}
export default function History({ shape }: { shape: Shape }) {
  const [from, setFrom] = useState(2020),
    [to, setTo] = useState(2025),
    [quarter, setQuarter] = useState(4);
  const [pair, setPair] = useState<Vegetation[]>(),
    [busy, setBusy] = useState(false),
    [error, warn] = useState("");
  const years = Array.from(
    { length: new Date().getUTCFullYear() - 2017 },
    (_, i) => i + 2018,
  );
  const clear = () => {
    setPair(undefined);
    warn("");
  };
  async function compare() {
    clear();
    setBusy(true);
    try {
      const results = await Promise.all(
        [from, to].map(async (year) => {
          const r = await fetch(
            "/api/analyze?layer=vegetation&year=" +
              year +
              "&quarter=" +
              quarter,
            {
              method: "POST",
              body: JSON.stringify(shape),
              headers: { "Content-Type": "application/json" },
              signal: AbortSignal.timeout(61000),
            },
          );
          if (!r.headers.get("content-type")?.includes("application/json"))
            throw Error("Scene unavailable. Try again later.");
          const body = await r.json();
          if (!r.ok) throw Error(year + " · " + body.error);
          return body;
        }),
      );
      setPair(results);
    } catch (e) {
      warn((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="history">
      <summary>Compare historical imagery</summary>
      <p>
        Compare two Sentinel-2 vegetation images from the same quarter. Earth
        Search receives the bounding box. Each image uses its own clear land
        pixels.
      </p>
      <div className="periods">
        <label>
          Earlier
          <select
            disabled={busy}
            value={from}
            onChange={(e) => {
              clear();
              setFrom(+e.target.value);
            }}
          >
            {years
              .filter((y) => y < to)
              .map((y) => (
                <option key={y}>{y}</option>
              ))}
          </select>
        </label>
        <label>
          Later
          <select
            disabled={busy}
            value={to}
            onChange={(e) => {
              clear();
              setTo(+e.target.value);
            }}
          >
            {years
              .filter((y) => y > from)
              .map((y) => (
                <option key={y}>{y}</option>
              ))}
          </select>
        </label>
        <label>
          Season
          <select
            disabled={busy}
            value={quarter}
            onChange={(e) => {
              clear();
              setQuarter(+e.target.value);
            }}
          >
            {["Jan–Mar", "Apr–Jun", "Jul–Sep", "Oct–Dec"].map((q, i) => (
              <option key={q} value={i + 1}>
                {q}
              </option>
            ))}
          </select>
        </label>
      </div>
      <button className="dark" disabled={busy} onClick={compare}>
        {busy ? "Reading images…" : "Compare scenes"}
      </button>
      {error && <p role="alert">{error}</p>}
      {pair && (
        <div aria-live="polite">
          <div className="scenes">
            {pair.map((d) => (
              <Scene data={d} key={d.id} />
            ))}
          </div>
          <div className="ramp">
            ≤ 0 <span /> 1 NDVI
          </div>
          <p>
            Mean difference {num(pair[1].ndvi - pair[0].ndvi, 3)}. Grey areas
            are masked. Timing, soil and shadows can affect greenness. Verify
            changes on site before drawing conclusions about carbon.
          </p>
          <small>
            Contains modified Copernicus Sentinel data ·{" "}
            {pair.map((x) => x.id).join(" · ")}
          </small>
        </div>
      )}
    </details>
  );
}
