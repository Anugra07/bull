"""Reproduce the v2 inventory model. python validation/harvest.py [downloaded CSV]"""

import csv, io, json, sys, urllib.request, hashlib
from pathlib import Path
import numpy as np

URL = "https://jeromechave.github.io/pantropical_allometry/Chave_GCB_Direct_Harvest_Data.csv"
raw = (
    Path(sys.argv[1]).read_bytes()
    if len(sys.argv) > 1
    else urllib.request.urlopen(URL, timeout=30).read()
)
rows = list(csv.reader(io.StringIO(raw.decode(), newline=None)))[1:]
sites = np.array([r[0] for r in rows])
d, height, mass, density = np.array([r[1:] for r in rows], dtype=float).T
assert len(d) == 4004 and len(set(sites)) == 58
assert np.isfinite(np.log(np.array([d, height, mass, density]))).all()


def fit(x, y):
    design = np.column_stack([np.ones(len(x)), np.log(x)])
    offset, power = np.linalg.lstsq(design, np.log(y), rcond=None)[0]
    # Duan's smearing correction is estimated with training residuals only.
    factor = np.mean(y / np.exp(offset + power * np.log(x)))
    return np.exp(offset) * factor, power


def validate(x):
    predicted = np.zeros_like(mass)
    for site in sorted(set(sites)):
        test = sites == site
        scale, exponent = fit(x[~test], mass[~test])
        predicted[test] = scale * x[test] ** exponent
    r = predicted - mass
    return dict(
        maeKg=np.mean(abs(r)),
        rmseKg=np.mean(r**2) ** 0.5,
        biasKg=np.mean(r),
        medianAbsPct=100 * np.median(abs(r / mass)),
        meanSiteMAEkg=np.mean(
            [np.mean(abs(r[sites == s])) for s in sorted(set(sites))]
        ),
    )


x = density * d * d * height
scale, exponent = fit(x, mass)
print(
    json.dumps(
        dict(
            dataset=URL,
            sha256=hashlib.sha256(raw).hexdigest(),
            trees=len(d),
            sites=len(set(sites)),
            baseline=validate(d),
            full=validate(x),
            scale=scale,
            power=exponent,
        ),
        indent=2,
    )
)
