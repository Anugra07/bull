import Link from "next/link";
import field from "../../tests/validation/kashmir.json";
import { evaluate } from "@/lib/regional";
import train from "../../tests/hindcast.json";
import test from "../../tests/validation/india.json";
import { num } from "@/lib/projects";
const results = evaluate(train, test);
const sensorRows = [
  ["Radar", 58.93, 82.2],
  ["Optical", 51.94, 61.9],
  ["Combined", 51.1, 65.65],
] as const;
export default function Evidence() {
  return (
    <article className="evidence">
      <small className="tag">Bull 2.3 · 27 December 2026</small>
      <h1>How well does Bull predict?</h1>
      <p>
        We checked mapped biomass against field plots and tested forecasts
        against later maps. The two tests answer different questions. We still
        need representative inventories covering whole parcels.
      </p>
      <h2>How closely did the map match field plots?</h2>
      <div className="batchStatus">
        <small>Kashmir Himalaya · 2021 · {field.valid} field plots</small>
        <div className="amount">{num(field.raw.mae, 2)} Mg/ha</div>
        Mean absolute difference between the CTrees pixel and the field
        estimate. The map averaged {num(-field.raw.bias, 2)} Mg/ha lower.
        Require a field check before using these stocks.
      </div>
      <p>
        Each 20 × 20 m plot samples only part of a nominal 100 m pixel. The
        field team estimated biomass from measured trees. The gap can reflect
        differences in area, forest density, allometry and map error. Applying
        that gap as a correction to other sites would be unjustified.
      </p>
      <h3>Can local data help?</h3>
      <p>
        Two plots lacked a usable vegetation index. We compared methods on the
        remaining {field.matched} plots, holding out one of ten geographic
        groups at a time. The local models use the study’s optical NDVI, CTrees,
        or both. The training mean predicts one constant from the other groups.
      </p>
      <table>
        <caption>Matched plot errors in Mg/ha</caption>
        <thead>
          <tr>
            <th>Method</th>
            <th>MAE</th>
            <th>RMSE</th>
            <th>Bias</th>
          </tr>
        </thead>
        <tbody>
          {Object.entries(field.models).map(([name, m]) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              <td>{num(m.mae, 1)}</td>
              <td>{num(m.rmse, 1)}</td>
              <td>{num(m.bias, 1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        The NDVI model had the lowest MAE. Its 95% bootstrap range was{" "}
        {num(field.models.NDVI.low, 1)}–{num(field.models.NDVI.high, 1)} Mg/ha
        across 10,000 resamples of whole groups. This range describes variation
        in average error. It cannot predict the error on your parcel.
      </p>
      <p>
        Optical preprocessing may have used information from the full study.
        CTrees training overlap is unknown. These exploratory fits remain
        outside live estimates.
      </p>
      <small>
        Derived from{" "}
        <a href="https://zenodo.org/records/14329733">
          Rashid &amp; Kashani’s field data
        </a>{" "}
        and{" "}
        <a href="https://registry.opendata.aws/ctrees-agb-100m-global/">
          Yang et al., CTrees
        </a>{" "}
        · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.
      </small>
      <h2>How closely did we predict the next map?</h2>
      <div className="batchStatus">
        <small>36 checks · 12 Indian windows · 2023–25</small>
        <div className="amount">0.77 Mg/ha</div>Mean absolute error when
        carrying the last map forward. A three-year trend scored 0.96 Mg/ha.
        Smaller is better.
      </div>
      <h2>Two regional forecasts</h2>
      <p>
        For each latitude band, we fitted the mean annual change from 2016–22
        and added it to the preceding map value, with a floor of zero. Both
        fitted models had higher mean absolute error than the unchanged map.
        Bull keeps the latter as its reference.
      </p>
      {results.map((r) => (
        <section key={r.region}>
          <h3>
            {r.region === "south" ? "Below 16° N" : "16° N and above"} · India
            sample
          </h3>
          <small>
            {r.training} training sites · {r.sites} separate test sites · Fitted
            change +{num(r.annual, 3)} Mg/ha/year
          </small>
          <table>
            <caption>Errors in Mg/ha</caption>
            <thead>
              <tr>
                <th>Rule</th>
                <th>MAE</th>
                <th>RMSE</th>
                <th>Bias</th>
              </tr>
            </thead>
            <tbody>
              {[r.persistence, r.regional].map((s, i) => (
                <tr key={i}>
                  <th scope="row">{i ? "Regional" : "Last map"}</th>
                  <td>{num(s.mae, 3)}</td>
                  <td>{num(s.rmse, 3)}</td>
                  <td>{num(s.bias, 3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            Last-map error varied by site. Site MAEs ranged from{" "}
            {num(r.persistence.minSite, 2)} to {num(r.persistence.maxSite, 2)}{" "}
            Mg/ha.
          </p>
        </section>
      ))}
      <p>
        MAE averages absolute errors. RMSE gives larger errors more weight.
        Positive bias indicates overestimation. These site ranges describe the
        sample only. Sites were clustered, outcomes had been examined in earlier
        work, and retrospective maps can use later information. A single
        parcel’s mean pixel uncertainty cannot establish a confidence interval.
      </p>
      <h2>Independent satellite evidence</h2>
      <p>
        He and colleagues tested models on 156 held-out Mexican forest inventory
        plots. The table compares yearly PALSAR-2 radar and Sentinel-2 optical
        features by training source. These published results belong to the
        study’s models. Bull has not rerun the original field analysis.
      </p>
      <table>
        <caption>Published field RMSE · Mg/ha</caption>
        <thead>
          <tr>
            <th>Input</th>
            <th>Field trained</th>
            <th>GEDI trained</th>
          </tr>
        </thead>
        <tbody>
          {sensorRows.map(([name, field, gedi]) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              <td>{num(field, 2)}</td>
              <td>{num(gedi, 2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Adding radar reduced field-trained RMSE by{" "}
        {num(sensorRows[1][1] - sensorRows[2][1], 2)} Mg/ha versus optical
        alone. With GEDI training it raised RMSE by{" "}
        {num(sensorRows[2][2] - sensorRows[1][2], 2)} Mg/ha. A local inventory
        comparison matters before adding sensors.
      </p>
      <small>
        Adapted from{" "}
        <a href="https://escholarship.org/uc/item/7cj2616p">
          He et al. (2026), tables 8–9
        </a>{" "}
        · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.
      </small>
      <h2>Test a parcel against field data</h2>
      <p>
        In My parcels, use the satellite template with independent estimates of
        dry biomass for the same year and footprint. Compare Bull and all three
        alternatives on identical rows. Never substitute NDVI for biomass. Keep
        training parcels out of the test.
      </p>
      <p>
        In a separate test of the tree inventory tool, four harvested Brazilian
        trees had a mean absolute error of 2,114 kg per tree. This small sample
        cannot establish parcel accuracy.
      </p>
      <p>
        <Link href="/guide">Sources and assumptions</Link> ·{" "}
        <a href="https://github.com/Anugra07/bull/tree/main/validation">
          Reproduce the checks
        </a>
      </p>
      <Link className="btn dark" href="/saved">
        My parcels →
      </Link>
    </article>
  );
}
