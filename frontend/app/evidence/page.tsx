import Link from "next/link";
import field from "../../tests/validation/recheck.json";
const main = field.main.models;
const improvement =
  100 * (1 - main["Local CTrees"].mae / main["Raw CTrees"].mae);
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
      <small className="tag">Bull 2.4 · 27 December 2026</small>
      <h1>How well does Bull predict?</h1>
      <p>
        We checked mapped biomass against field plots and tested forecasts
        against later maps. The two tests answer different questions. We still
        need representative inventories covering whole parcels.
      </p>
      <h2>Does local calibration help in Kashmir?</h2>
      <div className="batchStatus">
        <small>Kashmir Himalaya · 2021 · {field.main.n} plots · 10 zones</small>
        <div className="amount">{num(improvement, 1)}% lower MAE</div>
        Local calibration reduced mean absolute error from{" "}
        {num(main["Raw CTrees"].mae, 2)} to {num(main["Local CTrees"].mae, 2)}{" "}
        Mg/ha. The remaining error is large. The local fit beat both
        alternatives in just four zones.
      </div>
      <p>
        The original 275 records gave 513.39 Mg/ha of error against the raw map.
        Four survey IDs occurred at two locations each. We set aside all eight
        rows, three without a unique workbook match and 16 where the two
        locations differed by more than 50 m.
      </p>
      <p>
        Each field estimate uses tree measurements from 20 × 20 m of a nominal
        100 m map pixel. This difference in area limits what the results say
        about whole parcels. Use field verification before acting.
      </p>
      <table>
        <caption>Location-checked plots · errors in Mg/ha</caption>
        <thead>
          <tr>
            <th>Method</th>
            <th>MAE</th>
            <th>RMSE</th>
            <th>Bias</th>
          </tr>
        </thead>
        <tbody>
          {Object.entries(main).map(([name, m]) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              <td>{num(m.mae, 2)}</td>
              <td>{num(m.rmse, 2)}</td>
              <td>{num(m.bias, 2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        For each zone, we fitted a straight line on the other nine zones.
        Predicting the mean of those training plots came close. The fitted
        model’s advantage over the mean ranged from −7.22 to +21.79 Mg/ha in a
        paired 95% bootstrap interval. The interval includes zero. Bull keeps
        the original map and flags parcels overlapping the study area for
        review.
      </p>
      <Link className="btn dark" href="/calibrate">
        Re-run the calibration →
      </Link>
      <h3>Independent Sentinel-2 check</h3>
      <p>
        On {field.optical.n} matched plots, we repeated the analysis with three
        September 2021 scenes. The study’s preprocessed vegetation index gave
        MAE {num(field.optical.models["Study NDVI"].mae, 2)} Mg/ha. The
        independently extracted index gave{" "}
        {num(field.optical.models["Sentinel-2"].mae, 2)}. Combining it with
        CTrees gave {num(field.optical.models["CTrees + Sentinel-2"].mae, 2)}{" "}
        versus {num(field.optical.models["Local CTrees"].mae, 2)} for calibrated
        CTrees alone.
      </p>
      <p>
        Dates, masks, scale and preprocessing differ. We cannot assume the
        published index’s performance transfers to live imagery. The study’s
        preprocessing may include information across zones. Upstream training
        overlap is unknown.
      </p>
      <p>
        Contains modified Copernicus Sentinel data (2021). The retrospective
        comparisons are exploratory. The interval uses 10,000 resamples of whole
        zones with fixed predictions. It describes variation in mean errors
        across this sample.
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
