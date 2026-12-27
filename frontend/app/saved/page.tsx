"use client";
import { useState, useEffect } from "react";
import Portfolio from "@/components/Portfolio";
import Compare from "@/components/Compare";
import Link from "next/link";
import { Download, Trash2, FolderClosed } from "lucide-react";
import { Project, num, saved, persist, download } from "@/lib/projects";
export default function Saved() {
  const [list, set] = useState<Project[]>([]),
    [error, warn] = useState("");
  useEffect(() => {
    queueMicrotask(() => {
      try {
        set(saved());
      } catch {
        warn("Browser storage unavailable. Check your browser settings.");
      }
    });
  }, []);
  function remove(p: Project) {
    if (!confirm("Remove " + p.name + " from this browser?")) return;
    const next = list.filter((i) => i.id !== p.id);
    try {
      persist(next);
      set(next);
    } catch {
      warn("Cannot update browser storage.");
    }
  }
  return (
    <article>
      <small className="tag">
        <FolderClosed /> Local workspace
      </small>
      <h1>My parcels</h1>
      <p>
        Saved in this browser only. Export a copy before clearing browser data.
        Import an exported boundary to refresh it on another device.
      </p>
      {error && <p role="alert">{error}</p>}
      <Link className="btn dark" href="/batch">
        Screen a collection →
      </Link>
      <p>
        <Link href="/calibrate">Test local calibration →</Link>
      </p>
      <Portfolio list={list} />
      {list.length === 0 ? (
        <div className="empty">
          <h2>No saved parcels yet</h2>
          <p>Open the example or run a parcel analysis, then choose Save.</p>
        </div>
      ) : (
        list.map((p) => (
          <div className="row" key={p.id}>
            <Link href={"/?id=" + p.id}>
              {p.name}
              <small>
                {num(p.report.ha)} ha · {p.report.date}
              </small>
            </Link>
            <div className="actions">
              <button
                aria-label={"Export " + p.name}
                onClick={() => download(p)}
              >
                <Download />
              </button>
              <button aria-label={"Remove " + p.name} onClick={() => remove(p)}>
                <Trash2 />
              </button>
            </div>
          </div>
        ))
      )}
      <Compare key={list.map((p) => p.id).join(",")} parcels={list} />
      <Link className="btn dark" href="/">
        Open workspace →
      </Link>
      <p>
        Looking for an earlier cloud project? The previous database is offline.
        This release cannot retrieve or migrate those records.
      </p>
    </article>
  );
}
