# Bull · Forest carbon screening

Bull helps field teams choose where to check a map against an inventory. Draw a boundary or import a GeoJSON or KML file, compare ten annual biomass maps, check greenness against a cloud-filtered Sentinel-2 scene and export the result.

![Example screening in Kodagu, with an illustrative boundary and real satellite estimates](docs/workspace.png)

The illustrative Harangi Ridge parcel is 805.73 hectares. It implies no ownership or partnership. The example contains modified Copernicus Sentinel data (2025), OpenStreetMap attribution and derived CTrees estimates.

## Version 2.4

[Screen a collection](https://bull-zeta.vercel.app/batch) of up to 500 parcels, compare same-quarter Sentinel-2 vegetation images and print a branded screen. The customer package also supports grouped raster reads and local change alerts. [Field results](https://bull-zeta.vercel.app/evidence) show substantial discrepancies after checking 275 Himalayan plot records. [Re-run the calibration](https://bull-zeta.vercel.app/calibrate) on the 248 location-checked pairs or use your own CSV. Use local inventories to check before making decisions.

## Run an evaluation

Use Node.js 24 and npm. Run `./start.sh` for a checked build on http://127.0.0.1:3000. For development, run `cd frontend && npm ci && npm run dev`. The Next.js application includes its own analysis API. No Supabase, Earth Engine or cloud account is required.

[Customer deployment guide](frontend/PILOT.md) · [Evidence and limitations](validation/README.md) · [Research workspace](https://bull-zeta.vercel.app)

The public workspace is a noncommercial research demonstration. Evaluate a customer-hosted instance behind an authenticated gateway before using any sensitive data. To discuss a field comparison on existing infrastructure, [contact Anugra](mailto:anugragupta07@gmail.com?subject=Bull%20field%20evaluation).

## Check a field season

Save the analyzed boundaries and open **My parcels**. Download the comparison template and enter independent, same-year dry biomass estimates for each footprint. Optionally include the estimate from your current method. Bull calculates bias and error for both methods, ranks the biggest discrepancies and prints a review list. The CSV stays in the browser. The example is excluded. A small pilot can test a workflow. General accuracy requires independent, representative sites.

## What changed

- November 2025 introduced map drawing, stock accounting, trend, fire and baseline heuristics. The old commit messages include a percentage claim without a reproducible field benchmark.
- February 2026 added India-oriented training, GEDI correction, soil downscaling, stocking models and a redesigned interface. Trainers could generate artificial labels on data failure. The bundled metadata cannot substantiate deployment accuracy.
- March 2026 adjusted Earth Engine integration and startup. During the December audit the configured database no longer resolved and the separate API served an older route set. No old records were deleted or migrated.
- Version 2 replaces that dependency chain with direct raster reads, overlap weighting, explicit coverage checks, geographic holdouts for tree biomass, an annual no-change reference and editable planning assumptions. Risk, soil and long-term calculations require your own inputs. Feedback, validation and reporting are separated from the static example. Reports stay in browser storage until exported.

The old FastAPI, Supabase and Earth Engine code and earlier method notes are historical research only. The old routes are not part of the release. Do not start the legacy API against confidential projects. Verified tenant isolation, data rights and measurement provenance would be prerequisites to reactivating it. Historical model deserialization is disabled by default.

## Limits

Use for triage. No registry issuance, credit valuation, blue-carbon measurement, independently verified parcel accuracy or guarantees of future growth. A mapped change can be smaller than sensor and model error. Confirm decisions using dated field measurements and an applicable methodology.
