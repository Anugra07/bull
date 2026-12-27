"""Run in a scratch directory with pairs.json, the GIS files and sheets/*.xlsx.
Only derived map/reference pairs by district and aggregate statistics are published.
"""
import csv
import json
import re
import subprocess
from collections import Counter, defaultdict
from pathlib import Path
import openpyxl
import numpy as np
from pyproj import Transformer
import rasterio
import shapefile

scenes = ['S2A_43SDT_20210902_1_L2A','S2A_43SET_20210919_1_L2A','S2B_43SDU_20210917_1_L2A']
records = list(shapefile.Reader("Field_derived_AGB").iterShapeRecords())
pairs = json.loads(Path("pairs.json").read_text())
assert len(records) == len(pairs) == len({p['cell'] for p in pairs}) == 275
assert all(p['ctrees'] >= 0 and r.record.bio_ha_new == p['field'] and
           r.record.SID[:3] == p['group'] for r,p in zip(records,pairs))

def workbook_locations():
    transform = Transformer.from_crs(4326,32643,always_xy=True)
    coords = defaultdict(list)
    files = sorted(Path("sheets").glob("*.xlsx"))
    assert len(files)==10
    for file in files:
        workbook = openpyxl.load_workbook(file, read_only=True, data_only=True)
        rows = list(workbook.active.values)
        workbook.close()
        for i,row in enumerate(rows):
            if i<2:
                continue
            for j,cell in enumerate(row):
                if not isinstance(cell,str) or not re.fullmatch('[A-Za-z]{3} *[0-9]{1,3}',cell.strip()):
                    continue
                for value in rows[i-2][j:j+5]:
                    parts=re.findall(r'\d{2}\.\d+',str(value))
                    if len(parts)!=2:
                        continue
                    lat,lon=sorted(map(float,parts))
                    if 73<lon<77 and 32<lat<36:
                        coords[cell.strip()].append(transform.transform(lon,lat))
                        break
    return coords

def optical_index():
    # These STAC items have earthsearch:boa_offset_applied=true. Use aligned
    # ~80 m overviews from all bands for the independent sensitivity check.
    values=np.full(len(records),np.nan)
    for scene in scenes:
        tile=scene.split('_')[1]
        prefix='https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/43/S/'
        layers=[]
        for key,band in [('red','B04'),('nir','B08'),('scl','SCL')]:
            name=scene+'_'+key+'.tif'
            if not Path(name).exists():
                url=prefix+tile[3:]+'/2021/9/'+scene+'/'+band+'.tif'
                end='3999999' if key=='scl' else '7999999'
                subprocess.run(['curl','-fsSL','--retry','2','--max-time','180','--range','0-'+end,
                                '--max-filesize',str(int(end)+1),'-o',name+'.part',url],check=True)
                Path(name+'.part').rename(name)
            with rasterio.open(name) as ds:
                assert ds.crs.to_epsg()==32643 and ds.transform.a==(20 if key=='scl' else 10)
                layers.append(ds.read(1,out_shape=(1373,1373)).astype(float))
                affine=ds.transform*ds.transform.scale(ds.width/1373,ds.height/1373)
                if key=='red':
                    grid=affine
                assert grid.almost_equals(affine)
        red,nir,mask=layers
        for i,p in enumerate(records):
            x,y=p.shape.points[0]
            selected='43SDU' if y>=3800000 else ('43SET' if x>=500000 else '43SDT')
            if selected!=tile:
                continue
            u,v=(~grid)*(x,y)
            assert 0<=u<1373 and 0<=v<1373
            at=int(v),int(u)
            if mask[at] in [4,5] and min(red[at],nir[at])>0:
                values[i]=(nir[at]-red[at])/(nir[at]+red[at])
    return values

coords=workbook_locations()
counts=Counter(r.record.SID for r in records)
def check(r):
    sid=r.record.SID
    if counts[sid]!=1:
        return 'repeated'
    if len(coords[sid])!=1:
        return 'unmatched'
    if np.linalg.norm(np.array(coords[sid][0])-r.shape.points[0])>50:
        return 'distance'
    return 'include'
reason=[check(r) for r in records]
keep=np.array(reason)=='include'
group=np.array([p['group'] for p in pairs])
field=np.array([p['field']/1000 for p in pairs])
mapped=np.array([p['ctrees'] for p in pairs])
study=np.array([p['ndvi'] for p in pairs])
independent=optical_index()
matched=keep & (abs(study)<=1) & np.isfinite(independent)
ids=sorted(set(group))
assert len(set(group[matched]))==len(ids)==10
def evaluate(mask,models):
    out={}
    errors={}
    sizes=np.array([sum(mask & (group==g)) for g in ids])
    draws=np.random.default_rng(20261227).integers(len(ids),size=(10000,len(ids)))
    def interval(loss):
        means=loss[draws].sum(axis=1)/sizes[draws].sum(axis=1)
        return np.quantile(means,[.025,.975]).round(2).tolist()
    for name,features in models.items():
        pred=mapped.copy()
        if features is not None:
            X=np.column_stack([np.ones(len(field)),*features])
            for g in ids:
                train,test=mask & (group!=g),mask & (group==g)
                coeff,_,rank,_=np.linalg.lstsq(X[train],field[train],rcond=None)
                assert rank==X.shape[1]
                pred[test]=np.maximum(0,X[test] @ coeff)
        err=pred-field
        losses=np.array([abs(err[mask & (group==g)]).sum() for g in ids])
        errors[name]=losses
        e=err[mask]
        stats=dict(mae=abs(e).mean(),bias=e.mean(),rmse=np.sqrt(np.mean(e**2)))
        out[name]={k:round(float(v),2) for k,v in stats.items()}
        out[name]['range']=interval(losses)
    return dict(n=int(mask.sum()),models=out,
                improvementOverMean=interval(errors['Training mean']-errors['Local CTrees']),
                improvementOverMap=interval(errors['Raw CTrees']-errors['Local CTrees']))
base={'Raw CTrees':None,'Training mean':[],'Local CTrees':[mapped]}
result=dict(audit=Counter(reason),main=evaluate(keep,base),
            sensitivity=evaluate(np.array(reason)!='repeated',base),
            optical=evaluate(matched,{**base,'Study NDVI':[study],'Sentinel-2':[independent],
                                      'CTrees + Sentinel-2':[mapped,independent]}))
Path('recheck.json').write_text(json.dumps(result,indent=2,allow_nan=False)+'\n')
with open('kashmir.csv','w',newline='') as file:
    writer=csv.writer(file,lineterminator='\n')
    writer.writerow(['parcel_id','zone','year','map_mg_ha','field_mg_ha'])
    for i in np.flatnonzero(keep):
        writer.writerow(['plot-'+str(i+1),group[i],2021,mapped[i],field[i]])
