# Bull 2.2 · Customer-hosted evaluation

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
