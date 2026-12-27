"use client";
import { useState } from "react";
import { Printer } from "lucide-react";
export default function Brand() {
  const [org, setOrg] = useState(""),
    [by, setBy] = useState(""),
    [accent, color] = useState("#143e31");
  return (
    <>
      <details>
        <summary>Brand a sustainability report</summary>
        <p>
          Create an internal screening brief. These settings stay in this tab.
          Choose Save as PDF in the print dialog.
        </p>
        <label>
          Organization
          <input
            maxLength={55}
            value={org}
            placeholder="Your organization"
            onChange={(e) => setOrg(e.target.value)}
          />
        </label>
        <label>
          Prepared by
          <input
            maxLength={55}
            value={by}
            onChange={(e) => setBy(e.target.value)}
          />
        </label>
        <label>
          Report colour
          <select value={accent} onChange={(e) => color(e.target.value)}>
            <option value="#143e31">Forest</option>
            <option value="#193957">Ocean</option>
            <option value="#713c29">Clay</option>
          </select>
        </label>
        <div className="mast" style={{ backgroundColor: accent }}>
          <b>{org.trim() || "Bull"}</b>
          <br />
          Sustainability review · Forest carbon screen
          {by.trim() && <div>Prepared by {by}</div>}
        </div>
        <button className="dark" onClick={() => window.print()}>
          <Printer />
          Print or save PDF
        </button>
      </details>
      <div className="printMast mast" style={{ backgroundColor: accent }}>
        <b>{org.trim() || "Bull"}</b>
        <br />
        Sustainability review · Forest carbon screen
        {by.trim() && <div>Prepared by {by}</div>}
      </div>
    </>
  );
}
