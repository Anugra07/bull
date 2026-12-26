"""Bounded integration check. Uses a LOCAL server and public CTrees data."""
from concurrent.futures import ThreadPoolExecutor
import http.client
import json
from pathlib import Path
import sys
import time

windows=json.loads(Path(__file__).with_name("hindcast.json").read_text())
def one(site):
    x,y=site["x"],site["y"]
    ring=[[x,y],[x+.02,y],[x+.02,y+.02],[x,y+.02],[x,y]]
    payload=json.dumps({"type":"Polygon","coordinates":[ring]})
    client=http.client.HTTPConnection("127.0.0.1",int(sys.argv[1]),timeout=65)
    start=time.monotonic()
    try:
        client.request("POST","/api/analyze",payload,{"Content-Type":"application/json"})
        response=client.getresponse()
        data=json.loads(response.read())
        if response.status==200:
            assert len(data["series"])==10
            assert all(abs(a-b)<.001 for a,b in zip(site["series"],data["series"]))
        else:
            assert response.status in (429,503) and "series" not in data
            assert int(response.getheader("Retry-After"))>0
        return response.status,round(time.monotonic()-start,3)
    finally:
        client.close()

with ThreadPoolExecutor(max_workers=4) as pool:
    results=[]
    for batch in range(4):
        sites=windows[4*batch:4*batch+4]
        received=list(pool.map(one,sites))
        print(batch+1,received,flush=True)
        results+=received
        retry=[site for site,(code,_) in zip(sites,received) if code==429]
        if retry:
            time.sleep(15)
            recovered=list(pool.map(one,retry))
            print("retry",recovered,flush=True)
            results+=recovered
            assert all(code==200 for code,_ in recovered)
    assert sum(code==200 for code,_ in results)==16
