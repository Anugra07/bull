"use client";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useState, useEffect, useRef, Suspense } from "react";
import {
  Pentagon,
  Upload,
  Undo2,
  X,
  Check,
  Bookmark,
  Download,
  Layers,
  LoaderCircle,
  MapPin,
  ArrowRight,
  RotateCcw,
} from "lucide-react";
import {
  demo,
  Project,
  saved,
  persist,
  download,
  boundary,
  num,
} from "@/lib/projects";
import { Point, readShape, Shape, hectares, bounds } from "@/lib/parcel";
import Brand from "./Brand";
import Results from "./Results";
const ParcelMap = dynamic(() => import("./Map"), {
  ssr: false,
  loading: () => (
    <div className="mapload">
      <span role="status">Loading interactive map…</span>
      <small>Modified Copernicus Sentinel data 2025</small>
    </div>
  ),
});
function Query({ select }: { select: (id: string | null) => void }) {
  const id = useSearchParams().get("id");
  useEffect(() => select(id), [id, select]);
  return null;
}
export default function Workspace() {
  const [selected, select] = useState<string | null>(null);
  return (
    <>
      <Suspense fallback={null}>
        <Query select={select} />
      </Suspense>
      <ParcelWorkspace key={selected || "home"} selected={selected} />
    </>
  );
}
function ParcelWorkspace({ selected }: { selected: string | null }) {
  const [project, display] = useState(demo),
    [pending, stage] = useState<Shape | null>(null);
  const [name, rename] = useState(""),
    [drawing, draw] = useState(false),
    [points, plot] = useState<Point[]>([]);
  const [error, warn] = useState(""),
    [busy, wait] = useState(false),
    [heat, toggle] = useState(false),
    [stored, mark] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const upload = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (selected)
      queueMicrotask(() => {
        try {
          const p = saved().find((item) => item.id === selected);
          if (!p) throw Error();
          display(p);
          mark(true);
        } catch {
          warn(
            "Saved parcel unavailable in this browser. Showing the example.",
          );
        }
      });
    return () => controller.current?.abort();
  }, [selected]);
  const shape = drawing ? null : pending || project.shape;
  const [w, s, e, n] = bounds(project.shape);
  function reset() {
    controller.current?.abort();
    controller.current = null;
    draw(false);
    plot([]);
    stage(null);
    warn("");
    wait(false);
    toggle(false);
  }
  function choose(newShape: Shape, title: string) {
    reset();
    stage(newShape);
    rename(title.slice(0, 70));
  }
  async function run() {
    if (!pending || busy || !name.trim()) return;
    wait(true);
    warn("");
    const c = new AbortController();
    controller.current = c;
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(pending),
        signal: AbortSignal.any([c.signal, AbortSignal.timeout(60000)]),
      });
      if (!response.headers.get("content-type")?.includes("application/json"))
        throw Error("Analysis timed out. Please retry.");
      const data = await response.json();
      if (!response.ok)
        throw Error(data.error || "Could not analyze this parcel.");
      if (c.signal.aborted) return;
      display({
        shape: pending,
        name: name.trim(),
        report: data,
        id: crypto.randomUUID(),
      });
      mark(false);
      reset();
    } catch (err) {
      if (!c.signal.aborted) {
        wait(false);
        warn(
          err instanceof DOMException && err.name === "TimeoutError"
            ? "Analysis timed out. Your boundary is saved in this form. Please retry."
            : err instanceof TypeError
              ? "Connection lost. Please retry."
              : (err as Error).message,
        );
      }
    }
  }
  function save() {
    try {
      persist([project, ...saved().filter((p) => p.id !== project.id)]);
      mark(true);
      warn("");
    } catch {
      warn("Browser storage is full or disabled. Export your GeoJSON instead.");
    }
  }
  const isExample = project.id === "example";
  return (
    <div className="workspace">
      <section
        aria-label="Parcel map"
        className={"mapwrap " + (drawing ? "drawing" : "")}
      >
        <ParcelMap
          shape={shape}
          report={!pending && !drawing ? project.report : undefined}
          drawing={drawing}
          heat={heat}
          points={points}
          add={(p) => {
            warn("");
            plot((prev) => (prev.length < 599 ? [...prev, p] : prev));
          }}
        />
        <div className="tools">
          {drawing ? (
            <>
              <button
                aria-label="Undo point"
                onClick={() => plot(points.slice(0, -1))}
                disabled={!points.length}
              >
                <Undo2 />
              </button>
              <button
                className="dark"
                disabled={points.length < 3}
                onClick={() => {
                  try {
                    choose(
                      readShape({
                        type: "Polygon",
                        coordinates: [[...points, points[0]]],
                      }),
                      "New parcel",
                    );
                  } catch (e) {
                    warn((e as Error).message);
                  }
                }}
              >
                <Check /> Finish ({points.length})
              </button>
              <button aria-label="Cancel drawing" onClick={reset}>
                <X />
              </button>
            </>
          ) : (
            <>
              <button
                className="dark"
                disabled={busy}
                onClick={() => {
                  reset();
                  draw(true);
                }}
              >
                <Pentagon /> Draw parcel
              </button>
              <button disabled={busy} onClick={() => upload.current?.click()}>
                <Upload /> Import
              </button>
            </>
          )}
        </div>
        <input
          aria-label="Import parcel boundary"
          type="file"
          hidden
          ref={upload}
          accept=".geojson,.json,.kml"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            try {
              if (f.size > 500000)
                throw Error(
                  "Choose a KML or GeoJSON file smaller than 500 KB.",
                );
              choose(
                boundary(await f.text()),
                f.name.replace(/\.[^.]+$/, "") || "New parcel",
              );
            } catch (err) {
              warn(
                err instanceof SyntaxError
                  ? "Invalid file. Choose a GeoJSON or KML polygon."
                  : (err as Error).message,
              );
            }
          }}
        />
        {!pending && !drawing && (
          <div className="layers">
            <button aria-pressed={heat} onClick={() => toggle(!heat)}>
              <Layers /> Biomass <span className="switch" />
            </button>
            {heat && (
              <div>
                0 <i /> 200+ Mg/ha
              </div>
            )}
          </div>
        )}
        {drawing && (
          <div className="maphelp">
            Tap the map to add corners. Minimum 10 ha.
          </div>
        )}
      </section>
      <section className="panel" aria-label="Analysis">
        {error && (
          <div className="alert" role="alert">
            {error}
            <button aria-label="Dismiss error" onClick={() => warn("")}>
              <X />
            </button>
          </div>
        )}
        {drawing ? (
          <>
            <small className="tag">New parcel</small>
            <h1>Mark the boundary</h1>
            <p>
              Pan or zoom to your site. Use the pin button to jump to
              coordinates. Add at least three corners, then finish the shape.
            </p>
            <p>
              For a surveyed boundary, import a GeoJSON or KML polygon instead.
            </p>
            <button onClick={reset}>Cancel drawing</button>
          </>
        ) : pending ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run();
            }}
          >
            <small className="tag">New screening</small>
            <h1>{num(hectares(pending))} hectares</h1>
            <label>
              Parcel name
              <input
                value={name}
                disabled={busy}
                required
                maxLength={70}
                onChange={(e) => rename(e.target.value)}
              />
            </label>
            <p>
              Check the outline on the map. Bull reads 2016–2025 biomass maps
              and the latest pixel uncertainty for this boundary.
            </p>
            <p>
              Only the geometry goes to the analysis service. Names and saved
              reports stay in this browser.
            </p>
            <button className="dark" disabled={busy || !name.trim()}>
              {busy ? (
                <>
                  <LoaderCircle className="spin" /> Reading satellite maps…
                </>
              ) : (
                <>
                  Run analysis <ArrowRight />
                </>
              )}
            </button>
            <button type="button" onClick={reset}>
              Cancel
            </button>
          </form>
        ) : (
          <>
            <div className="between">
              <small className="tag">
                {isExample ? "Example parcel" : "Parcel report"}
              </small>
              <div className="actions">
                <button
                  aria-label={stored ? "Saved on this device" : "Save parcel"}
                  title={
                    stored ? "Saved in this browser" : "Save in this browser"
                  }
                  onClick={save}
                  disabled={stored}
                >
                  {stored ? (
                    <>
                      <Check /> Saved
                    </>
                  ) : (
                    <>
                      <Bookmark /> Save
                    </>
                  )}
                </button>
                <button
                  onClick={() => download(project)}
                  title="Download GeoJSON"
                >
                  <Download /> Export
                </button>
              </div>
            </div>
            <h1>{project.name}</h1>
            <div className="place">
              <MapPin />
              {isExample
                ? "Kodagu, Karnataka · India"
                : num((s + n) / 2, 4) + ", " + num((w + e) / 2, 4)}
            </div>
            <Results
              key={project.id}
              report={project.report}
              shape={project.shape}
            />
            <Brand key={"brand" + project.id} />
            <button
              className="refresh"
              onClick={() => choose(project.shape, project.name)}
            >
              <RotateCcw /> Rerun this boundary
            </button>
          </>
        )}
      </section>
    </div>
  );
}
