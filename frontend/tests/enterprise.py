"""Run offline using recorded values, or add live to read both historical scenes."""
import csv, json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
base = sys.argv[1].rstrip("/")
sample = json.loads((root/"src/lib/sample.json").read_text())
feature = {"type":"Feature","properties":{"name":"Test parcel"},"geometry":{"type":"Polygon","coordinates":[[[75.81,12.44],[75.82,12.44],[75.82,12.45],[75.81,12.45],[75.81,12.44]]]}}

def layout(p):
    assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
    p.add_script_tag(path=str(root/"node_modules/axe-core/axe.min.js"))
    issues=p.evaluate("async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target).slice(0,4)])")
    print(p.url,issues)
    assert not issues

def simulated(route):
    earlier="2020" in route.request.url
    route.fulfill(json=dict(date="2020-12-27" if earlier else "2025-12-11",id="sample-"+str(earlier),ndvi=.808619 if earlier else .811805,clear=9,total=10,image=dict(width=2,height=2,pixels="APj4AA==")))

with sync_playwright() as pw:
    browser=pw.chromium.launch()
    for width in (1366,390):
        p=browser.new_page(viewport={"width":width,"height":900})
        errors=[]
        p.on("pageerror",lambda e:errors.append(str(e)))
        p.goto(base,wait_until="networkidle")
        p.get_by_text("Brand a sustainability report").click()
        p.get_by_label("Organization").fill("Bull · Illustrative portfolio")
        p.get_by_label("Prepared by").fill("Forest research team")
        p.get_by_label("Report colour").select_option(label="Ocean")
        if width>500:
            p.pdf(path="branded.pdf",format="A4",print_background=True,display_header_footer=False)
        p.get_by_text("Compare historical imagery").click()
        if width<500 or "live" not in sys.argv:
            p.route("**/api/analyze?layer=vegetation*",simulated)
        p.get_by_role("button",name="Compare scenes").click()
        p.wait_for_selector(".scenes, .history [role=alert]",timeout=70000)
        print(p.locator(".history").inner_text()[-520:])
        expect(p.locator(".scenes")).to_contain_text(["2020-12-27"])
        expect(p.locator(".scenes")).to_contain_text("2025-12-11")
        assert p.locator("canvas").count()>=2
        p.locator(".history").screenshot(path="history"+str(width)+".png")
        layout(p)
        p.get_by_label("Earlier").select_option("2019")
        expect(p.locator(".scenes")).to_have_count(0)
        p.goto(base+"/evidence",wait_until="networkidle")
        expect(p.locator(".evidence table")).to_have_count(4)
        expect(p.locator(".evidence")).to_contain_text("513.39")
        layout(p)
        p.goto(base+"/calibrate",wait_until="networkidle")
        p.get_by_role("button",name="Run Kashmir benchmark").click()
        expect(p.locator(".outcome")).to_contain_text("274.77")
        expect(p.locator(".outcome")).to_contain_text("Correction withheld")
        p.get_by_text("See errors by zone").click()
        expect(p.locator(".outcome details tbody tr")).to_have_count(10)
        with p.expect_download() as event:
            p.get_by_role("button",name="Export held-out predictions").click()
        exported=list(csv.DictReader(event.value.path().read_text().splitlines()))
        assert len(exported)==248 and all(r["status"]=="held-out zone" for r in exported)
        event.value.save_as("kashmir-results.csv")
        p.get_by_text("Use your own field records").click()
        posted=[]
        p.on("request",lambda r:posted.append(r.url) if r.method!="GET" else None)
        p.get_by_label("Calibration CSV").set_input_files(str(root/"public/kashmir-2021.csv"))
        expect(p.locator(".outcome")).to_contain_text("Your field check")
        assert not posted
        layout(p)
        p.screenshot(path="calibration"+str(width)+".png",full_page=True)
        p.get_by_role("button",name="Clear results").click()
        expect(p.locator(".outcome")).to_have_count(0)
        p.goto(base+"/batch",wait_until="networkidle")
        p.route("**/api/analyze",lambda r:r.fulfill(json=sample))
        p.locator('input[type=file]').set_input_files(dict(name="inventory.geojson",mimeType="application/json",buffer=json.dumps(dict(type="FeatureCollection",features=[feature,feature,{}])).encode()))
        p.get_by_role("button",name="Start screening").click()
        expect(p.locator(".batchStatus")).to_contain_text("1 complete · 0 pending · 2 flagged")
        with p.expect_download() as event:
            p.get_by_role("button",name="Download CSV").click()
        data=list(csv.DictReader(event.value.path().read_text().splitlines()))
        assert len(data)==3 and data[0]["status"]=="ok" and data[1]["status"]=="Duplicate boundary."
        layout(p)
        assert not errors,errors
        p.close()
    browser.close()
