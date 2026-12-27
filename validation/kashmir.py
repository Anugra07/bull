"""Rebuild 2021 field pairs. Requires pyshp and pyproj. Run in a scratch directory."""
from pathlib import Path
import subprocess
import json
import shapefile
from pyproj import Transformer

base = 'https://zenodo.org/api/records/14329733/files/'
for ext in ('shp', 'dbf', 'shx', 'prj'):
    file = Path('Field_derived_AGB.' + ext)
    if not file.exists():
        tmp = file.with_suffix(file.suffix + '.part')
        subprocess.run(['curl', '-fsSL', '--retry', '2', '--max-time', '60',
                        '--max-filesize', '200000', '-o', str(tmp),
                        base + file.name + '/content'], check=True)
        tmp.replace(file)

transform = Transformer.from_crs(32643, 4326, always_xy=True)
rows = []
for obs in shapefile.Reader("Field_derived_AGB.shp").iterShapeRecords():
    lon, lat = transform.transform(*obs.shape.points[0])
    r = obs.record
    assert 73 < lon < 77 and 32 < lat < 36 and r.bio_ha_new > 0
    rows.append(dict(group=r.SID[:3], field=r.bio_ha_new, ndvi=r.ndvi,
                     x=int((180 + lon)*1125), y=int((90-lat)*1125)))
assert len(rows)==275
Path("plots.json").write_text(json.dumps(rows))
