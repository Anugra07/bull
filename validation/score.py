"""Score external plot comparisons. Inputs from kashmir.py and extract.ts."""
import json
from pathlib import Path
import numpy as np

pairs = json.loads(Path("pairs.json").read_text())
assert len(pairs) == len({p["cell"] for p in pairs}) == 275
groups = np.array([p["group"] for p in pairs])
field = np.array([p["field"] for p in pairs], dtype=float) / 1000
ndvi = np.array([p["ndvi"] for p in pairs])
ctrees = np.array([p["ctrees"] for p in pairs], dtype=float)
assert np.isfinite(field).all() and (field > 0).all()
valid = np.isfinite(ctrees) & (ctrees >= 0)
matched = valid & (abs(ndvi) <= 1)
assert len(set(groups[matched])) == 10

def score(errors, group):
    absolute = np.abs(errors)
    ids = sorted(set(group))
    sizes = np.array([np.sum(group == g) for g in ids])
    losses = np.array([absolute[group == g].sum() for g in ids])
    # Cluster bootstrap on frozen out-of-fold errors. Each replicate resamples
    # ten entire geographic groups. The estimate weights plots equally.
    draws = np.random.default_rng(20261227).integers(len(ids), size=(10000, len(ids)))
    mae = losses[draws].sum(axis=1) / sizes[draws].sum(axis=1)
    low, high = np.quantile(mae, [.025, .975])
    metrics = dict(mae=absolute.mean(), rmse=np.sqrt(np.mean(errors**2)),
                   bias=errors.mean(), low=low, high=high)
    return {k: round(float(v), 2) for k, v in metrics.items()}

def predict(*features):
    x = np.column_stack([np.ones(len(pairs)), *features])
    result = np.full(len(pairs), np.nan)
    for g in sorted(set(groups)):
        train, test = matched & (groups != g), matched & (groups == g)
        coeff, _, rank, _ = np.linalg.lstsq(x[train], field[train], rcond=None)
        assert rank == x.shape[1]
        result[test] = np.maximum(0, x[test] @ coeff)
    return result

models = {"Raw CTrees":ctrees, "Training mean":predict(), "NDVI":predict(ndvi),
          "Local CTrees":predict(ctrees), "CTrees + NDVI":predict(ctrees, ndvi)}
out = dict(total=len(pairs), valid=int(valid.sum()), matched=int(matched.sum()),
           raw=score((ctrees-field)[valid], groups[valid]),
           models={k:score((v-field)[matched], groups[matched]) for k,v in models.items()},
           counts={g:int((matched & (groups==g)).sum()) for g in sorted(set(groups))})
print(json.dumps(out, indent=2, allow_nan=False))
