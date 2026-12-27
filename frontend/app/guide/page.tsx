import Link from "next/link";
import { source } from "@/lib/parcel";
import { pilot } from "@/lib/projects";
export default function Guide() {
  return (
    <article>
      <small className="tag">Method · v2</small>
      <h1>What the map can tell you</h1>
      <p>
        Bull screens forest parcels for a closer look in the field. Harangi
        Ridge is an illustrative boundary in Karnataka. The map values come from
        real satellite products. The example implies no ownership, project
        registration or endorsement.
      </p>
      <Link className="btn dark" href="/">
        Open workspace →
      </Link>
      <h2>Start with a boundary</h2>
      <p>
        Draw at least three corners or import one WGS84 GeoJSON feature or KML
        file. Holes and disjoint polygons are supported. Use 10–10,000 ha, at
        most 600 vertices, latitude within ±80° and spans up to 0.2° per axis.
        Smaller parcels can be dominated by mixed pixels. Use the map pin to
        navigate by latitude and longitude.
      </p>
      <h2>From biomass to carbon</h2>
      <p>
        We measure the polygon on the WGS84 ellipsoid. For each year from 2016
        to 2025 we clip the boundary against the nominal 100 m grid and weight
        each pixel by its spherical overlap area. We divide raw values by ten,
        retain zero and exclude negatives. The same valid footprint must cover
        at least 95% of your parcel across all years. The mean of that footprint
        represents the parcel.
      </p>
      <div className="note">
        Estimated stock (tC) = dry aboveground biomass (Mg/ha) × area (ha) ×
        0.47
      </div>
      <p>
        The carbon fraction is a screening default from{" "}
        <a href="https://www.ipcc-nggip.iges.or.jp/public/2006gl/pdf/4_Volume4/V4_04_Ch4_Forest_Land.pdf">
          IPCC forest guidance, table 4.3
        </a>
        . One Mg is one metric tonne. Roots, soil, litter and dead wood are
        excluded. The overlay shows intersecting pixels at full size. Boundary
        pixels have only partial weight.
      </p>
      <p>
        Mean pixel uncertainty summarizes the provider’s 2025 uncertainty layer.
        It is not a confidence interval for parcel carbon. Neighboring pixels
        can share errors. High uncertainty, partial coverage or an unexpected
        change warrants a site visit.
      </p>
      <h2>Vegetation check</h2>
      <p>
        On request, we query{" "}
        <a href="https://earth-search.aws.element84.com/v1">Earth Search</a>{" "}
        with your bounding box and choose the lowest reported cloud cover from
        up to 50 matches in 2025 or each selected quarter. Historical images use
        a fixed NDVI colour scale. Each date has its own mask. We require
        offset-corrected Sentinel-2 L2A data and one scene covering the parcel.
        We average four red and near-infrared readings per 20 m cell, then
        calculate (NIR − red) / (NIR + red). We average valid cells with centers
        inside the parcel, retaining vegetation and bare ground classes only.
        Below 70% clear land coverage, the check abstains. Season, shadows and
        soil affect greenness.
      </p>
      <h2>Forecast checks</h2>
      <Link href="/evidence">View regional results and field benchmarks →</Link>
      <p>
        We compare carrying the latest value forward with adding the annualized
        change over the last three years, floored at zero. Across 66 one-year
        comparisons from 2023–2025 on 22 geographic windows, mean absolute error
        was 1.37 Mg/ha for persistence, 1.52 for drift and 1.41 for per-site
        selection. We use persistence. Two other windows failed the coverage
        threshold. These sites form a convenience sample. The chart and six
        local comparisons give context for your parcel. The maps are
        retrospective reconstructions, so this comparison can be optimistic. It
        does not validate a future project impact.
      </p>
      <p>
        On a second set of 12 Indian windows and 36 retrospective checks,
        persistence averaged 0.77 Mg/ha absolute error versus 0.96 for drift.
        The target was another map year. Independent inventory comparisons are
        still needed.
      </p>
      <h2>Field measurements</h2>
      <p>
        Upload one tropical tree per CSV row. Supply a unique ID, diameter at
        breast height (5–212 cm), total height (1.2–70.7 m) and wood density
        (0.09–1.2 g/cm³). Use a consistent sampling protocol. Inventories are
        compared separately from satellite estimates.
      </p>
      <p>
        We fit a log-linear model on the{" "}
        <a href="https://jeromechave.github.io/pantropical_allometry.htm">
          Chave et al. harvest database
        </a>
        , correcting retransformation bias with training residuals. Dry
        kilograms per tree are approximately 0.06730 × (density × diameter² ×
        height)⁰·⁹⁷⁵⁹.
      </p>
      <p>
        Holding out each of 58 sites once across 4,004 trees gave 285 kg mean
        absolute error per tree, versus 454 kg for diameter alone. Root mean
        squared error was 1,237 kg. Large errors remain possible. This test does
        not measure parcel accuracy or establish local suitability.
      </p>
      <p>
        On{" "}
        <a href="https://doi.org/10.1098/rsos.201458">
          four large trees harvested in Brazil in 2018
        </a>
        , the model using published wood densities overestimated the combined
        dry mass by 11.7%. Mean absolute error was 2,114 kg per tree. Most of
        the excess came from one tree. This small external check is a reason to
        verify influential measurements. It cannot calibrate a local project.
      </p>
      <p>
        For soil, use a measured layer. Carbon in tC/ha equals 0.1 × organic
        carbon in g/kg × fine earth bulk density in g/cm³ × depth in cm × fine
        earth volume fraction. Avoid double correcting bulk density for coarse
        fragments.
      </p>
      <h2>Before making a claim</h2>
      <p>
        This screen does not establish additionality, project emissions,
        leakage, permanence or eligibility for credits. Review{" "}
        <a href="https://verra.org/methodologies/vm0047-afforestation-reforestation-and-revegetation-v1-1/">
          VM0047 for revegetation
        </a>{" "}
        or{" "}
        <a href="https://verra.org/methodologies/vm0033-methodology-for-tidal-wetland-and-seagrass-restoration-v2-1/">
          VM0033 for tidal wetlands
        </a>{" "}
        with a qualified practitioner. This release does not model blue carbon.
      </p>
      <h2>Sources and privacy</h2>
      <p>
        Area-weighted derivatives of{" "}
        <a href={source}>CTrees global aboveground biomass</a> by Yang et al.
        (2026), DOI 10.82924/7VMB-ZV66,{" "}
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.
        Harangi imagery contains modified Copernicus Sentinel data (11 December
        2025, S2C 43PEP). Elsewhere the base map is ©{" "}
        <a href="https://www.openstreetmap.org/copyright">
          OpenStreetMap contributors
        </a>
        .
      </p>
      <p>
        We send polygon coordinates to our server to read relevant raster tiles
        from AWS. The application does not store those requests in a database.
        Hosting services may record request metadata. OpenStreetMap receives
        viewed tile requests. Saved reports are local to this browser. Only use
        boundaries you can share. Field CSVs and core inputs stay on your
        device.
      </p>
      <a className="btn dark" href={pilot}>
        Send feedback ↗
      </a>
    </article>
  );
}
