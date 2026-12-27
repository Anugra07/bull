# Bull 2.4 · Customer-hosted evaluation

This package runs on a customer-controlled machine with Node.js 24 LTS and npm. No database, billing setup or API keys are needed. Use a separate browser profile for evaluation. Use only approved, non-sensitive test parcels.

## Install and verify

Run inside this directory.

```sh
npm ci
npm audit --omit=dev --audit-level=high
npm run lint
npm test
npm run build
npm run typecheck
npm start -- --hostname 127.0.0.1 --port 3000
```

Visit http://127.0.0.1:3000 and check /api/health. That endpoint checks process readiness only. Open the example, export it, then reimport the GeoJSON and run the analysis. Expect about 805.7 ha, 126.3 Mg/ha and 47,825 tC with the December 2026 data snapshot. The optional vegetation check depends on scene availability. Stop with Ctrl+C.

## Authenticated access for one evaluator

Keep Node on loopback. Use the customer's existing authenticated TLS proxy or the enclosed [Caddy](https://caddyserver.com/docs/caddyfile/directives/basic_auth) configuration on a dedicated, customer-controlled machine. This configuration is for one evaluator. Shared machines need additional controls because another local process could reach the loopback service. Do not expose port 3000 externally.

Use Caddy 2.11.9 or a compatible patched release. In a separate shell, provision BULL_HOST (DNS name only), BULL_USER (single username), BULL_CERT and BULL_KEY (absolute paths to the existing PEM chain and key) in the gateway's environment. Generate a strong unique password and use the interactive prompt below. Never pass a password on the command line. Keep credentials outside the repository, browser app and logs.

```sh
BULL_HASH="$(caddy hash-password)"
export BULL_HASH
./pilot-gateway.sh
```

The gateway listens on 127.0.0.1 port 8443 by default. To allow network access set BULL_BIND to a private interface only after restricting inbound traffic to authorized clients. Set BULL_PORT or BULL_NODE_PORT to override the gateway or loopback service port. Use the certificate hostname and HTTPS. Verify unauthenticated requests to / and /api/health return 401 and signed-in requests succeed. Close the dedicated browser profile after evaluation, rotate credentials and restart the gateway to revoke access. Keep the existing certificate renewal process active.

The gateway bounds request sizes, strips credentials and applies timeouts. The application accepts three simultaneous distinct analyses per worker. Identical in-flight geometry and layer requests share work until completion. A worker can accept a burst of 30 requests and recovers one token every two seconds. On 429 or 503, honor Retry-After. Configure customer-side rate limits and access logs that exclude bodies, parcel IDs, credentials and coordinates. There is no distributed quota or tenant isolation. Retain a known-good build for rollback.

To test with a one-use login and temporary certificate on loopback, start Node and run `python3 tests/gateway.py /path/to/caddy 3000` with OpenSSL 3 installed. For a bounded test against public rasters, run `python3 tests/capacity.py 3000`. It submits four groups of four distinct fixed footprints and retries throttled requests. This is a short integration check. Confirm expected traffic and provider terms before deploying.

## What leaves the machine

Servers read public GeoTIFF ranges from ctrees-agb-100m-global.s3.us-west-2.amazonaws.com. The optional vegetation check sends the bounding box to earth-search.aws.element84.com and reads sentinel-cogs.s3.us-west-2.amazonaws.com. Browsers request map tiles from tile.openstreetmap.org. This is an online product. Follow the [OSM tile policy](https://operations.osmfoundation.org/policies/tiles/). Replace the basemap URL and attribution in components/Map.tsx with a contracted or internally hosted service before scaling. Feedback opens the local mail client. Field measurements stay in the tab. Saved parcel geometry and statistics persist unencrypted in browser local storage. Export GeoJSON before resetting storage.

## Field comparison

1. Record the selection criteria, forest type and survey dates before viewing results. Keep a separate list of excluded blocks and reasons. Analyze and save each eligible boundary, then open **My parcels**.
2. Download the comparison CSV. Match its IDs to parcel names using the disclosure on the page. Remove unused rows. Use one row per unique, non-overlapping site and one year from 2016–2025. Check for overlapping, reordered or redrawn versions manually.
3. Supply an independent parcel-level estimate for the same footprint and year in dry aboveground Mg/ha. A tree count or a single unrepresentative plot cannot stand in for this estimate. Optionally include your existing method on every row. Upload the CSV in the same browser. The comparison runs locally and clears on navigation.
4. Save the printed comparison privately. Signed bias is mean predicted minus field biomass. MAE averages absolute differences. RMSE takes the square root of mean squared differences. All parcels have equal weight. Check the largest differences first and document what the team would change.

## Pilot acceptance

Use a reserved set of representative local parcels with dated, co-located permanent plots. Agree on coverage and error criteria with the inventory lead before testing. Match dry aboveground biomass, units, sampling design and year. Record exclusions, signed bias, MAE, RMSE and residuals by forest type and size. Compare with the customer's incumbent method and the no-change baseline. Account for reference uncertainty and hold out entire projects. Do not tune against the acceptance set. Review outliers in the field. This is a screening tool. It does not quantify tradable credits.

See /guide for methodology and attribution. CTrees-derived statistics from Yang et al. (2026), DOI 10.82924/7VMB-ZV66, CC BY 4.0. Harangi imagery contains modified Copernicus Sentinel data (2025). Tree coefficients fitted from Chave et al. (2014), DOI 10.1111/gcb.12629. Confirm data and software licensing with the project owner before any redistribution.

## Review changes across saved parcels

Use My parcels to rank changes since a selected year. Bull displays the latest saved analysis for each matching boundary and excludes the built-in example. Exact coordinate matches ignore ring starting point, order, direction and elevation. Review approximate or overlapping sites manually. A high rank alone cannot demonstrate a loss. The field inventory now identifies the most influential tree. Check its measurements first. See the [external harvest test](https://github.com/Anugra07/bull/blob/main/validation/README.md) for context.

## Collections and monitoring

In **My parcels → Screen a collection**, preview a WGS84 GeoJSON FeatureCollection of 1–500 features (8 MB limit). The browser submits one valid shape at a time. Pause or resume in the same tab. Download a CSV before leaving. Rows retain their source position and a status. Avoid overlapping boundaries. The duplicate guard only checks equivalent vertex sequences.

For many parcels, run the grouped reader on the customer's machine after npm ci. Use a private directory outside the source tree. Replace the example paths below. The CLI reports completion on standard error and writes CSV on standard output. Use a fresh output filename.

```sh
umask 077
npm run --silent batch -- /private/parcels.geojson > /private/screen.csv
npm run --silent monitor -- /private/parcels.geojson /private/observations
npm run --silent monitor -- /private/parcels.geojson /private/observations --watch
```

The batch tool shares nearby CTrees reads up to 228 × 228 cells and clips each shape independently. Separated sites require more calls. The CSV includes coverage, valid cells, ten dry biomass estimates and mean pixel uncertainty. Exit code 2 indicates incomplete results. Retry the affected rows when appropriate. No portfolio total is implied.

The monitor sends each bounding box to Earth Search and reads Sentinel data from AWS. It checks sites sequentially. Use a small watchlist first. The newest eligible scene from the last 45 days must have at least 70% usable land. The first result sets a baseline. An older or repeated scene creates no alert. A gap over 60 days resets the baseline. By default an NDVI decline of at least 0.12 triggers review. Set BULL_NDVI_DROP in (0, 2] to customize this heuristic. Timing, vegetation cycles, clouds, shadows and coverage differences can cause false alarms. Inspect field records. The trigger cannot quantify loss or fire.

The optional watch process waits 24 hours after each pass. Keep it running under the customer's supervision. No hosted scheduler or email is included. Newly triggered alerts go to standard output. The local monitor.json contains previous baselines, current checks, failures and cumulative alerts. Restrict permissions and set a retention policy. Failed observations preserve the baseline. Check the completion timestamp and errors after each pass. Avoid concurrent runs. After an interruption, verify no process is active before clearing an orphan monitor.json.lock.

## Reports and evidence

Use **Compare historical imagery** in Overview for two Sentinel-2 NDVI images within the same calendar quarter. Compare the actual dates and masks. Each mean uses its own clear pixels. **Brand a sustainability report** sets the organization, preparer and colour for a printable internal brief. Use A4 with browser headers disabled.

Open /evidence for field limitations. The seven-column template in My parcels accepts three additional matched estimates from the evaluator. Enter dry biomass in Mg/ha using the same footprint, year and sampling design. Independent estimates must be available for every row. Keep a record of exclusions. The measured Kashmir plot comparison revealed large map discrepancies. Validate the workflow locally before relying on any stock figure.

## Local calibration

Open /calibrate and run the Kashmir example. Expect 248 field pairs, 274.77 Mg/ha calibrated MAE, four winning zones and a withheld correction. The example is a plot-to-pixel stress test. The CSV is derived from [Rashid and Kashani](https://zenodo.org/records/14329733) and [Yang et al.](https://registry.opendata.aws/ctrees-agb-100m-global/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Bull matched locations, converted kg/ha to Mg/ha, excluded ambiguous records and removed direct plot identifiers.

Use a separate local CSV for a single landscape and year. Group related sites geographically before looking at outcomes. Pair each site with representative field biomass for the exact map footprint. Reserve additional independent blocks for external checks. Never include a zero in place of a missing estimate. Use blank field values for unsurveyed rows only.

The tab displays leave-one-zone-out scores. It never overwrites the stored map or forecasts. The following operating thresholds are exploratory product choices. Require at least 20 measured sites in five or more zones with at least two per zone. The fitted slope must be positive. Out-of-fold MAE must beat both raw map and training mean by over 5%, RMSE must fall versus both, and at least two thirds of zones must beat both on MAE. New estimates use the full fit only after these checks, for winning zones with positive in-range map values and predictions within the observed field range. Confirm any apparent benefit on the reserved external blocks.

Map screens and exports flag bounding boxes touching the 2021 plot envelope rounded out to 73.92–75.46 E and 33.48–34.62 N. The caution can extend beyond surveyed forests. No global offset has been applied.
