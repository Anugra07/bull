"""Check CSV matching and privacy with a local copy of a known map response.
The reference number here is a test input, never an accuracy observation.
"""
from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import sys
import json
import csv

root = Path(__file__).resolve().parents[1]
base = sys.argv[1].rstrip("/")
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    for width in [390,1366]:
        page = browser.new_page(viewport=dict(width=width,height=860))
        errors = []
        page.on("pageerror",lambda e: errors.append(str(e)))
        page.goto(base,wait_until="networkidle",timeout=60000)
        page.route("**/api/analyze",lambda route:route.fulfill(
            json=json.loads((root/"src/lib/sample.json").read_text())))
        page.get_by_role("button",name="Rerun this boundary").click()
        page.get_by_label("Parcel name").fill("QA parcel")
        page.get_by_role("button",name="Run analysis").click()
        page.get_by_role("heading",name="QA parcel").wait_for()
        page.get_by_role("button",name="Save parcel").click()
        page.get_by_role("link",name="My parcels").click()
        portfolio=page.locator(".portfolio")
        expect(portfolio).to_contain_text("QA parcel")
        portfolio.get_by_role("combobox").select_option("2016")
        expect(portfolio).to_contain_text("-1.79")
        with page.expect_download() as event:
            page.get_by_text("Download parcel template").click()
        header,parcel=list(csv.reader(event.value.path().read_text().splitlines()))
        assert len(header)==4 and parcel[0] and parcel[1:]==["","",""]
        posted=[]
        page.on("request",lambda r: posted.append(r.method) if r.method!="GET" else None)
        def submit(year):
            data=",".join(header)+"\n"+parcel[0]+","+str(year)+",120,118"
            page.get_by_label("Completed comparison CSV").set_input_files(
                dict(name="trial.csv",mimeType="text/csv",buffer=data.encode()))
        submit(2026)
        expect(page.locator(".compare [role=alert]")).to_be_visible()
        submit(2025)
        expect(page.locator(".compare table")).to_contain_text("6.29")
        expect(page.locator(".compare table")).to_contain_text("-2.00")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.add_script_tag(path=str(root/"node_modules/axe-core/axe.min.js"))
        flags=page.evaluate("async()=> (await axe.run()).violations.map(v=>v.id)")
        print(width,"comparison axe",flags, "outgoing uploads",posted)
        assert not flags and not posted
        page.get_by_role("button",name="Clear results").click()
        expect(page.locator(".compare table")).to_have_count(0)
        portfolio.get_by_role("link",name="QA parcel").click()
        expect(page.get_by_role("heading",name="QA parcel")).to_be_visible()
        page.reload(wait_until="networkidle")
        expect(page.get_by_role("heading",name="QA parcel")).to_be_visible()
        assert not errors,errors
        page.close()
        print(width,"CSV, clear, saved parcel deep link passed")
    browser.close()
