# Bull 2.0 evidence record

## Independent calculation checks

The sample footprint is synthetic. Its underlying raster observations are real modeled data. A second implementation using GDAL/Rasterio, GEOS/Shapely and PROJ calculated 805.73411756 hectares, 2016 biomass 128.082576 Mg/ha, 2025 biomass 126.288893 Mg/ha and mean 2025 pixel uncertainty 44.755631 Mg/ha. The web implementation agreed within 0.001 Mg/ha. Area changed from 808.85 ha using a spherical approximation to 805.73 ha using WGS84, a 0.39% correction. This tests extraction and arithmetic. Both implementations use the same source maps.

## Tree inventory benchmark

Source [Chave et al. 2014](https://jeromechave.github.io/pantropical_allometry.htm), 4,004 harvested trees in 58 site groups. Leave each site out, fit log-linear allometry and the retransformation factor on the remaining sites, then predict the excluded trees. The final coefficients in the app use the full data. Values below come from out-of-fold predictions. The baseline was trained separately with the same folds.

| Per-tree metric | Diameter only | Diameter, height and wood density |
| --- | ---: | ---: |
| Mean absolute error, kg | 453.75 | 284.89 |
| Root mean squared error, kg | 1,983.25 | 1,236.66 |
| Signed bias, kg | +126.96 | −4.87 |
| Median absolute percentage error | 33.54% | 22.98% |
| Mean of site MAEs, kg | 580.24 | 367.02 |

The 37.2% lower MAE is for the inventory model against a simple baseline. It cannot establish improvement over the old unverified parcel predictor, accuracy for an individual tree, or performance in a particular project. The model form was informed by published work on this same dataset. Obtain independent local validation before using estimates for decisions.

## Map prediction benchmark

[CTrees 100 m global AGB](https://registry.opendata.aws/ctrees-agb-100m-global/) from Yang et al. (2026), [DOI](https://doi.org/10.82924/7VMB-ZV66), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Bull extracts native cells, clips polygons, averages over a common valid footprint and applies the [IPCC forest carbon fraction](https://www.ipcc-nggip.iges.or.jp/public/2006gl/pdf/4_Volume4/V4_04_Ch4_Forest_Land.pdf) of 0.47 for screening. Density and uncertainty are divided by ten per the [provider example](https://github.com/ctrees-products/open-data-examples). The pixel uncertainty statistic is not a parcel confidence interval.

The benchmark fixes 24 geographic windows of 0.02 degrees per side. Two failed coverage at (100.6 E, 4.8 N) and (145.48 E, 16.28 S). For each remaining site, predict each year 2023, 2024 and 2025 using earlier published layer values only. Across 66 comparisons, average absolute error was 1.368 Mg/ha for persistence, 1.524 for three-year drift and 1.408 for per-site model selection using prior rolling errors. The release uses persistence. This is a model selection sample, not a final prospective test. Map reconstructions may use later data. Site selection is not representative. No measured plot validation of the satellite product has been performed.

Vegetation uses [Sentinel-2 L2A](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/S2L2A.html) via [Earth Search](https://element84.com/geospatial/introducing-earth-search-v1-new-datasets-now-available/). The sample scene S2C_43PEP_20251211_0_L2A gave NDVI 0.811805 over 20,076 of 20,124 centers. Single-scene NDVI is sensitive to season, shadows and soil. No direct conversion to biomass is made.

## Reproduction

From the repository root with Python 3.12, install numpy, pandas, joblib, rasterio, shapely and pyproj in a virtual environment. The scripts fetch public sources. For offline regression tests the web suite includes derived aggregate fixtures, not raw harvest records.

```sh
python validation/harvest.py
python validation/crosscheck.py
python -m unittest discover -s backend/tests
cd frontend
npm ci
npm run lint
npm test
npm run build
npm run typecheck
npm audit --omit=dev
```

Run the app, then execute `python tests/browser.py http://127.0.0.1:3000` from frontend with Playwright and its Chromium browser installed. Add `offline` to skip live data calls. The browser test writes screenshots and a PDF in the current working directory. To re-fetch annual observations use `npx tsx tests/hindcast.ts` and `npx tsx tests/sample.ts` in a scratch checkout because these replace their fixtures. Investigate any changed provider values before accepting them.

## Claims and follow-up

[VM0047](https://verra.org/methodologies/vm0047-afforestation-reforestation-and-revegetation-v1-1/) and [VM0033](https://verra.org/methodologies/vm0033-methodology-for-tidal-wetland-and-seagrass-restoration-v2-1/) involve project-specific work beyond a stock estimate. Bull does not certify compliance. Follow the acceptance protocol in [the pilot guide](../frontend/PILOT.md). Confirm performance under the intended concurrency, retention, uptime and identity controls before an enterprise rollout.
