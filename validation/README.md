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

The benchmark fixes 24 geographic windows of 0.02 degrees per side. Two failed coverage at (100.6 E, 4.8 N) and (145.48 E, 16.28 S). For each remaining site, predict each year 2023, 2024 and 2025 using earlier published layer values only. Across 66 comparisons, average absolute error was 1.368 Mg/ha for persistence, 1.524 for three-year drift and 1.408 for per-site model selection using prior rolling errors. The release uses persistence. This is a model selection sample, not a final prospective test. Map reconstructions may use later data. Site selection is not representative. The 2.0 test did not include field plots. See the 2.3 comparison below.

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

## External and geographic checks · 27 December 2026

The released 2.1 inventory coefficients and forecast rules were frozen for these checks. No parameters were adjusted on the observations below. Run `cd frontend`, then `npm ci` and `npm test`. To inspect the individual estimates run `npx tsx -e 'console.log(require("./tests/validation/evaluate.ts").evaluation)'`.

### Direct harvest

[Burt et al. (2021), Table 1](https://doi.org/10.1098/rsos.201458) describes [four large trees harvested in 2018 at Caxiuanã, Brazil](https://zenodo.org/records/4056899). The harvest postdates the 2014 training collection. See [the transformed observations](../frontend/tests/validation/burt.csv), adapted under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Diameter in metres was converted to cm and density from kg/m³ to g/cm³. For the primary test we used literature wood density, avoiding any density estimate weighted by harvested mass. Heights were measured after felling. Direct reference dry mass incorporates sampling and conversion uncertainty.

| Tree | Reference kg | Bull kg | Error kg |
| --- | ---: | ---: | ---: |
| T1 | 3960.1 | 3756.1 | −204.0 |
| T2 | 18584.2 | 24948.0 | +6363.8 |
| T3 | 8392.6 | 7992.1 | −400.5 |
| T4 | 5521.1 | 4034.0 | −1487.1 |

Mean absolute error was 2,113.87 kg, RMSE 3,275.35 kg and mean signed error +1,068.04 kg. Combined mass was 11.72% high. Substituting measured stem density gave MAE 2,023.34 kg and RMSE 3,153.56 kg. One influential stem dominates these results. Check diameter measurement height, buttresses, species, wood density and tree height. This tiny sample from one stand cannot support regional calibration or generalization to Indian parcels.

### Second map sample

The [12 new Indian windows](../frontend/tests/validation/india.json) are 0.01° squares extending east and north from each listed x, y in WGS84. The windows were selected before extraction and are distinct from the original 22. All 12 met the coverage threshold. No site was dropped. For each window, each 2023–25 estimate used preceding map years. CTrees-derived means under the same attribution and processing as above. Recreate each series using analyze(readShape(...)) with the same construction as tests/hindcast.ts, replacing 0.02 with 0.01.

| Rule | Comparisons | MAE Mg/ha | RMSE Mg/ha | Bias Mg/ha |
| --- | ---: | ---: | ---: | ---: |
| Last observed level | 36 | 0.774 | 1.189 | +0.070 |
| Three-year drift | 36 | 0.958 | 1.408 | −0.032 |

The default is unchanged. These convenience samples are retrospective, geographically clustered and correlated over time. Different sites can be easier to predict. Compare methods within the same cohort. Future-year validation and independent measured parcel inventories remain open.

## 2.3 · Independent plot comparison and regional experiments

On 27 December 2026 we matched 275 field-derived 2021 observations in the Kashmir Himalaya to 275 distinct CTrees pixels. [Rashid and Kashani, 2024](https://zenodo.org/records/14329733) and [methods](https://pmc.ncbi.nlm.nih.gov/articles/PMC11774804/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The authors estimate mass from field measurements and allometry. Survey plots are 20 × 20 m. Convert bio_ha_new from kg/ha to Mg/ha using the authors’ Scaling_AGB.pdf. As a cross-check KUP001 totals 51,981.19 kg over 400 m² in kupwara.xlsx. Multiplying by 25 yields 1,299,529.75 kg/ha, matching the attribute. Transform EPSG:32643 to WGS84 and take the containing 2021 map cell, using the same CTrees scaling and attribution as above.

Across all 275 plots mean absolute error was **513.39 Mg/ha** and bias was **−510.37**. This is a point-to-pixel stress test outside the app’s 10 ha minimum. Large differences can reflect spatial mismatch, site selection, sampling, model error and allometry. Never subtract this bias from other parcels. The observations came from an external study. Independence from every upstream training or optical preprocessing step could not be verified.

Two KUL plots had missing NDVI. For the remaining 273, fit least squares with intercept, hold out one entire SID prefix per fold (10 folds) and floor fitted predictions at zero. Raw CTrees requires no training. Weight each plot equally. Compare the same observations across methods. Results in Mg/ha follow.

| Method | MAE | RMSE | Bias | Bootstrap range for MAE |
|---|---:|---:|---:|---:|
| Raw CTrees | 514.83 | 605.15 | −511.79 | 418.26–578.25 |
| Other groups’ mean | 276.66 | 338.90 | −4.40 | 243.55–329.83 |
| Study NDVI | 148.47 | 217.34 | −4.05 | 118.24–202.45 |
| Calibrated CTrees | 268.71 | 330.55 | −4.30 | 232.50–327.71 |
| CTrees + NDVI | 150.99 | 214.46 | −4.40 | 122.85–202.88 |

Resample ten whole groups with replacement 10,000 times from fixed out-of-fold errors. The 2.5th and 97.5th percentiles indicate sampling sensitivity. With only ten groups this omits model refitting uncertainty and uncertainty in survey labels. NDVI comes from the study’s optical processing. It may contain full-sample calibration information. Never use the fitted coefficients on Bull’s single scenes. No operational prediction model was promoted.

Reproduce in a new empty directory, with REPO set to the absolute repository path, Node 24, frontend dependencies installed and numpy, pyproj and pyshp available in Python. The scripts fetch public field files and one bounded CTrees window.

```sh
python3 "$REPO/validation/kashmir.py"
"$REPO/frontend/node_modules/.bin/tsx" "$REPO/frontend/tests/validation/extract.ts"
python3 "$REPO/validation/score.py" > scores.json
diff -u "$REPO/frontend/tests/validation/kashmir.json" scores.json
```

### Regional forecasts

Two exploratory annual drift models add the regional mean of 2016–22 annual changes to the preceding year, floored at zero. Use the original windows within 68–98° E and 8–34° N, split at 16° N. Five southern and seven other training sites give +0.0935 and +0.1207 Mg/ha/year. On four southern and eight other test sites, 2023–25 MAE was respectively 1.148 and 0.603 versus 1.132 and 0.594 for persistence. Outcomes from previous evaluations had been seen. The holdouts are geographic and retrospective. The unchanged reference wins in both bands. Reproduce with npm test in frontend. The public evidence page also compares published PALSAR-2 and Sentinel-2 results from [He et al., tables 8 and 9](https://escholarship.org/uc/item/7cj2616p). Those independent authors’ results do not measure Bull performance.

## 2.4 · Kashmir retest, 27 December 2026

This analysis supersedes the 2.3 interpretation. The original 275 observations reproduce exactly from a new CTrees read, including 513.39 Mg/ha MAE. Four field IDs (BND005, BUD018, BUD022 and BUD029) each occur at two distinct GIS positions with identical inventory values. Counting pixels alone missed this issue. We excluded all eight rows, another three without a unique usable coordinate match in the survey workbooks and 16 exceeding 50 metres of separation in UTM 43N. The 50 m tolerance is a heuristic of half the nominal map resolution. Matching workbook locations does not verify survey quality.

The [248 derived pairs](../frontend/public/kashmir-2021.csv) contain pseudonymous row references and geographic groups. They use the [authors’ 2021 survey](https://zenodo.org/records/14329733) and [CTrees](https://registry.opendata.aws/ctrees-agb-100m-global/) with the same conversion and CC BY 4.0 attribution as above. The plot records describe 0.04 hectares each. Each retained record uses the CTrees native grid cell containing the GIS point. The map’s spatial support is larger than the plots, and the app normally aggregates over at least 10 hectares. A retrospective pixel comparison cannot measure prospective parcel accuracy. See the [CEOS biomass validation protocol](https://pure.aber.ac.uk/ws/portalfiles/portal/71118996/CEOS_WGCV_LPV_Biomass_Protocol_2021_V1.0.pdf).

Train a straight line with intercept from map biomass to field biomass on nine groups, floor estimates at zero, then test on every plot in the remaining group. Repeat for all ten district prefixes. Use the mean of each training fold as a second baseline. Each test observation receives equal weight.

| Method | MAE | RMSE | Bias | 95% range for MAE |
|---|---:|---:|---:|---:|
| Raw CTrees | 507.77 | 600.75 | −504.42 | 413.44–571.67 |
| Training mean | 284.30 | 342.95 | −4.51 | 251.05–337.38 |
| Local CTrees | 274.77 | 333.61 | −4.35 | 238.25–331.64 |

All values are Mg/ha. The 45.9% relative MAE reduction against raw CTrees compares identical rows. The improvement versus the training mean was 3.4%. The paired 95% intervals for improvement were +96.42 to +318.82 versus raw and −7.22 to +21.79 versus the training mean. Positive values favour calibration. Bootstrap 10,000 samples of ten entire groups with replacement, keeping predictions fixed. These intervals omit uncertainty from refitting, reference allometry and preprocessing. Only four groups beat both baselines. Keeping all 267 unique-ID rows regardless of location match gave 517.95 raw versus 270.22 calibrated MAE. Other exploratory fits included terrain, trees and stem measurements. No untouched prospective test was available. Do not apply the Kashmir fit to new sites.

### Independent optical sensitivity check

The authors describe shadow correction with a fitted model in their [methods](https://pmc.ncbi.nlm.nih.gov/articles/PMC11774804/). We cannot verify independence of that preprocessing from the full study. We extracted a separate optical index from three [Earth Search](https://earth-search.aws.element84.com/v1) offset-applied scenes. Contains modified Copernicus Sentinel data (2021), scenes S2A_43SDT_20210902_1_L2A, S2A_43SET_20210919_1_L2A and S2B_43SDU_20210917_1_L2A. Choose a single September scene per tile with relatively low cloud and under 10% missing coverage. Read red, near infrared and scene class overviews at approximately 80 m. Retain positive bands and classes 4 or 5. Match the containing overview pixel. These overviews can mix land and cloud. This check differs from the live 20 m display.

233 plots had both indices. MAE on these exact rows was 503.90 for unadjusted CTrees, 283.67 for the training mean, 274.26 for calibrated CTrees, 154.88 for study NDVI, 270.94 for separately extracted NDVI and 268.72 for the joint map and separate NDVI model. No evidence establishes a specific cause for the discrepancy. The optical fits stay offline.

### Reproduce

Use a scratch directory with the REPO variable pointing to the repository. Install frontend dependencies and Python packages numpy, pyshp, pyproj, openpyxl and rasterio. The following uses curl and bsdtar with RAR support. Download into an empty directory. The truncated scene files contain only the prefix required for overviews.

```sh
python3 "$REPO/validation/kashmir.py"
"$REPO/frontend/node_modules/.bin/tsx" "$REPO/frontend/tests/validation/extract.ts"
curl -fsSL https://zenodo.org/api/records/14329733/files/raw_data.rar/content -o raw_data.rar
mkdir sheets
bsdtar -xf raw_data.rar -C sheets '*.xlsx'
python3 "$REPO/validation/recheck.py"
diff -u "$REPO/frontend/tests/validation/recheck.json" recheck.json
diff -u "$REPO/frontend/public/kashmir-2021.csv" kashmir.csv
```

Run npm test in frontend for independent TypeScript checks including leakage, out-of-range prediction, unseen zones, duplicate labels and agreement with NumPy. The [interactive check](https://bull-zeta.vercel.app/calibrate) reads the same 248 pairs and exports held-out errors for inspection.
