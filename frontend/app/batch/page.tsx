"use client";
import { useState, useRef, useEffect } from "react";
import { parseBatch, summary, exportBatch, type Entry } from "@/lib/batch";
import { num } from "@/lib/projects";
import { fieldCaution } from "@/lib/parcel";
import Link from "next/link";
import { Layers, Download } from "lucide-react";

export default function Batch() {
  const [rows, setRows] = useState<Entry[]>([]),
    [busy, setBusy] = useState(false),
    [message, say] = useState(""),
    [reading, read] = useState(false);
  const control = useRef<AbortController | null>(null);
  useEffect(() => () => control.current?.abort(), []);
  const waiting = rows.filter((r) => r.shape && !r.report && !r.error).length;
  const done = rows.filter((r) => r.report).length;
  const failed = rows.length - waiting - done;
  async function open(file: File) {
    read(true);
    say("");
    setRows([]);
    try {
      if (file.size > 8000000) throw Error("Use at most 8 MB.");
      setRows(parseBatch(await file.text()));
    } catch (e) {
      say(
        e instanceof SyntaxError
          ? "Invalid GeoJSON file."
          : (e as Error).message,
      );
    } finally {
      read(false);
    }
  }
  async function run(retry = false) {
    const controller = new AbortController();
    control.current = controller;
    const { signal } = controller;
    setBusy(true);
    say("");
    const queue = rows.map((r) =>
      retry && r.shape ? { ...r, error: undefined } : { ...r },
    );
    setRows([...queue]);
    try {
      for (const item of queue) {
        if (!item.shape || item.error || item.report) continue;
        signal.throwIfAborted();
        const start = Date.now();
        const response = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(item.shape),
          signal: AbortSignal.any([signal, AbortSignal.timeout(61000)]),
        });
        if ([429, 503].includes(response.status)) {
          say(
            "Source busy. Resume after " +
              (response.headers.get("Retry-After") || 15) +
              " seconds.",
          );
          return;
        }
        if (!response.headers.get("content-type")?.includes("application/json"))
          throw Error();
        const data = await response.json();
        if (response.ok) item.report = summary(data);
        else item.error = data.error || "Request failed.";
        setRows(queue.map((r) => ({ ...r })));
        await new Promise((resolve) =>
          setTimeout(resolve, Math.max(0, 2100 - (Date.now() - start))),
        );
      }
    } catch {
      say(
        signal.aborted
          ? "Paused. Resume to continue."
          : "Connection interrupted. Resume to retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  function save() {
    const href = URL.createObjectURL(
      new Blob([exportBatch(rows)], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = href;
    a.download = "bull-screen.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(href), 2000);
  }
  return (
    <article className="bulk">
      <small className="tag">
        <Layers /> Portfolio analysis
      </small>
      <h1>Screen a collection</h1>
      <p>
        Choose a WGS84 GeoJSON FeatureCollection with up to 500 named parcels.
        Each boundary must cover 10–10,000 ha. Duplicate boundaries and invalid
        rows are flagged separately.
      </p>
      <label>
        Collection · up to 8 MB
        <input
          type="file"
          accept=".geojson,.json"
          disabled={busy || reading}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void open(f);
            e.target.value = "";
          }}
        />
      </label>
      <p>
        Preview stays in this tab. Starting sends valid boundaries one at a time
        for analysis. Keep this page open and download the CSV before leaving.
        Use the{" "}
        <a href="https://github.com/Anugra07/bull/blob/main/frontend/PILOT.md#collections-and-monitoring">
          local batch tool
        </a>{" "}
        for faster grouped reads and scheduled monitoring.
      </p>
      {message && <p role="status">{message}</p>}
      {rows.length > 0 && (
        <>
          <div className="batchStatus">
            <b aria-live="polite">
              {done} complete · {waiting} pending · {failed} flagged
            </b>
            <progress
              value={done + failed}
              max={rows.length}
              aria-label="Rows processed"
            />
            <div className="batchActions">
              {busy ? (
                <button onClick={() => control.current?.abort()}>Pause</button>
              ) : waiting > 0 ? (
                <button onClick={() => run()}>
                  {done ? "Resume" : "Start screening"}
                </button>
              ) : null}
              {!busy && rows.some((r) => r.error && r.shape) && (
                <button onClick={() => run(true)}>Retry analysis errors</button>
              )}
              <button onClick={save}>
                <Download />
                Download CSV
              </button>
            </div>
          </div>
          <p>
            2025 dry biomass in Mg/ha · CTrees · Values are estimates. Review
            the mean pixel uncertainty in the CSV before acting.
          </p>
          <ol>
            {rows.map((r) => (
              <li key={r.row}>
                <b>
                  {r.row} · {r.name}
                </b>
                <span>
                  {r.report
                    ? num(r.report.series[9], 2) + " Mg/ha"
                    : r.error || "Pending"}
                </span>
                {r.shape && fieldCaution(r.shape) && (
                  <small>{fieldCaution(r.shape)}</small>
                )}
              </li>
            ))}
          </ol>
        </>
      )}
      <Link href="/saved">← My parcels</Link>
    </article>
  );
}
