import rasterio as rio, shapely as sh, numpy as np, json
from pyproj import Geod
from rasterio.windows import from_bounds

g = sh.Polygon(
    [
        (75.836, 12.481),
        (75.844, 12.49),
        (75.854, 12.492),
        (75.858, 12.485),
        (75.869, 12.481),
        (75.865, 12.469),
        (75.85, 12.461),
        (75.838, 12.467),
    ]
)
measured = json.load(open("frontend/src/lib/sample.json"))
ha = abs(Geod(ellps="WGS84").geometry_area_perimeter(g)[0]) / 10000
print("WGS84 hectares", ha)
assert abs(measured["ha"] / ha - 1) < 0.000001
for y, suffix, key in [
    (2025, "", "series"),
    (2025, "_uncertainty_sem", "uncertainty"),
    (2016, "", "series"),
]:
    url = f"https://ctrees-agb-100m-global.s3.us-west-2.amazonaws.com/cogs/global_agb_100m_landsat0024_all_{y}_densenet_l1_agb_mosaic_100m_base_cd_ts{suffix}.tif"
    with (
        rio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_TIMEOUT=20),
        rio.open(url) as ds,
    ):
        w = from_bounds(*g.bounds, ds.transform)
        win = rio.windows.Window(
            int(w.col_off), int(w.row_off), int(w.width) + 2, int(w.height) + 2
        )
        data = ds.read(1, window=win).astype(float) / 10
        xx, yy = np.meshgrid(np.arange(data.shape[1]), np.arange(data.shape[0]))
        x, t = ds.window_transform(win) * (xx, yy)
        weights = sh.area(
            sh.intersection(g, sh.box(x, t + ds.transform.e, x + ds.transform.a, t))
        ) * np.cos(np.deg2rad(t))
        mean = np.average(data, weights=weights)
        ours = measured[key] if suffix else measured[key][y - 2016]
        print(y, key, mean, ours)
        assert abs(mean - ours) < 0.001
