"use client";
import Link from "next/link";
import { useState } from "react";
import { num, Project } from "@/lib/projects";
import { portfolio } from "@/lib/portfolio";
import { years } from "@/lib/parcel";

export default function Portfolio({ list }: { list: Project[] }) {
  const [year, select] = useState(2020);
  const rows = portfolio(list, year);
  if (!rows.length) return null;
  const max = Math.max(...rows.map((r) => Math.abs(r.change)), 0.001);
  return (
    <section className="portfolio">
      <small>
        FIELD REVIEW · {rows.length}{" "}
        {rows.length === 1 ? "BOUNDARY" : "BOUNDARIES"}
      </small>
      <h2>Where did the map change most?</h2>
      <label>
        Compare 2025 with{" "}
        <select value={year} onChange={(e) => select(+e.target.value)}>
          {years.slice(0, -1).map((y) => (
            <option key={y}>{y}</option>
          ))}
        </select>
      </label>
      <p>
        Ranked by absolute change in mapped dry biomass, in Mg/ha. Check field
        records before inferring a gain or loss.
      </p>
      <ol aria-live="polite">
        {rows.map(({ p, change }) => (
          <li key={p.id}>
            <Link href={"/?id=" + p.id}>{p.name}</Link>
            <strong>
              {change > 0 ? "+" : ""}
              {num(change, 2)}
            </strong>
            <div className="movement" aria-hidden="true">
              <div
                style={{
                  width: (Math.abs(change) / max) * 50 + "%",
                  [change < 0 ? "right" : "left"]: "50%",
                  backgroundColor: change < 0 ? "#ffc288" : "#d8fa80",
                }}
              />
            </div>
            <span>
              2025 mean pixel uncertainty ·{" "}
              {p.report.uncertainty == null
                ? "Unavailable"
                : num(p.report.uncertainty, 1) + " Mg/ha"}
            </span>
          </li>
        ))}
      </ol>
      <p>
        Newest save per identical boundary. The example is excluded. Pixel
        uncertainty describes individual cells and cannot establish the
        significance of a change.
      </p>
    </section>
  );
}
