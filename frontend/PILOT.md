# Bull 2.0 · Customer-hosted evaluation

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

For a network pilot, place this loopback service behind the customer's authenticated TLS reverse proxy or VPN. Limit incoming request sizes, concurrency and requests per user there. Set upstream timeout above 60 seconds. The application itself has no user accounts or tenant isolation. The in-process traffic budget is per worker. Do not expose it as an unrestricted paid multi-tenant service. Log response codes, upstream timeouts and durations, never request bodies or parcel IDs. Monitor 429 and 503 responses. Test rollback using the previous build and keep archived report exports.

## What leaves the machine

Servers read public GeoTIFF ranges from ctrees-agb-100m-global.s3.us-west-2.amazonaws.com. The optional vegetation check sends the bounding box to earth-search.aws.element84.com and reads sentinel-cogs.s3.us-west-2.amazonaws.com. Browsers request map tiles from tile.openstreetmap.org. This is an online product. Follow the [OSM tile policy](https://operations.osmfoundation.org/policies/tiles/). Replace the basemap URL and attribution in components/Map.tsx with a contracted or internally hosted service before scaling. Feedback opens the local mail client. Field measurements stay in the tab. Saved parcel geometry and statistics persist unencrypted in browser local storage. Export GeoJSON before resetting storage.

## Pilot acceptance

Use a reserved set of representative local parcels with dated, co-located permanent plots. Agree on coverage and error criteria with the inventory lead before testing. Match dry aboveground biomass, units, sampling design and year. Record exclusions, signed bias, MAE, RMSE and residuals by forest type and size. Compare with the customer's incumbent method and the no-change baseline. Account for reference uncertainty and hold out entire projects. Do not tune against the acceptance set. Review outliers in the field. This is a screening tool. It does not quantify tradable credits.

See /guide for methodology and attribution. CTrees-derived statistics from Yang et al. (2026), DOI 10.82924/7VMB-ZV66, CC BY 4.0. Harangi imagery contains modified Copernicus Sentinel data (2025). Tree coefficients fitted from Chave et al. (2014), DOI 10.1111/gcb.12629. Confirm data and software licensing with the project owner before any redistribution.
