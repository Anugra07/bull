from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import sys, json, time

base = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3487"
root = Path(__file__).resolve().parents[1]


def btn(p, t):
    return p.get_by_role("button", name=t, exact=True)


with sync_playwright() as pw:
    b = pw.chromium.launch()
    for w, h in [(1366, 875), (390, 844)]:
        p = b.new_page(viewport=dict(width=w, height=h), accept_downloads=True)
        errs = []
        p.on("pageerror", lambda e: errs.append(str(e)))
        p.on(
            "console",
            lambda msg: print(msg.text[:220]) if msg.type == "error" else None,
        )
        p.goto(base, wait_until="networkidle", timeout=60000)
        p.screenshot(path="screen" + str(w) + ".png", full_page=True)
        p.pdf(
            path="sample-report.pdf",
            format="A4",
            print_background=True,
            margin={"top": "14mm", "bottom": "14mm", "left": "14mm", "right": "14mm"},
        ) if w > 500 else None
        assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
        p.add_script_tag(path=str(root / "node_modules/axe-core/axe.min.js"))

        def axe():
            problems = p.evaluate(
                """async()=> (await axe.run()).violations.map(v=>[v.id,v.impact,v.nodes.map(n=>n.target).slice(0,4)])"""
            )
            print("axe", w, problems)
            assert not problems

        axe()
        if "visual" in sys.argv:
            continue
        expect(p.get_by_role("heading", name="Harangi Ridge")).to_be_visible()
        btn(p, "Biomass").click()
        expect(p.locator(".heat")).to_be_visible()
        btn(p, "Forecast").click()
        expect(p.get_by_text("2026 biomass outlook")).to_be_visible()
        btn(p, "Field data").click()
        p.get_by_label("Plot area in hectares").fill("0.25")
        p.locator('input[accept=".csv"]').set_input_files(
            str(root / "public/inventory-template.csv")
        )
        expect(p.get_by_text("2 trees", exact=False)).to_be_visible()
        expect(p.get_by_text("Check tree example-2")).to_be_visible()
        axe()
        btn(p, "Overview").click()
        btn(p, "Save parcel").click()
        p.get_by_role("link", name="My parcels").click()
        p.get_by_role("link", name="Harangi Ridge", exact=False).click()
        expect(btn(p, "Saved on this device")).to_be_visible()
        with p.expect_download() as event:
            btn(p, "Export").click()
        boundary = event.value.path()
        obj = json.load(open(boundary))
        assert (
            obj["geometry"]["type"] == "Polygon"
            and len(obj["properties"]["series"]) == 10
        )
        btn(p, "Draw parcel").click()
        for x, y in [(0.36, 0.35), (0.62, 0.40), (0.58, 0.72)]:
            container = p.locator(".leaflet-container")
            box = container.bounding_box()
            container.click(position={"x": box["width"] * x, "y": box["height"] * y})
        btn(p, "Finish (3)").click()
        expect(btn(p, "Run analysis")).to_be_visible()
        btn(p, "Cancel").click()
        f = p.locator("input[hidden]")
        f.set_input_files(
            {"name": "invalid.geojson", "mimeType": "application/json", "buffer": b"{}"}
        )
        expect(p.locator("main").get_by_role("alert")).to_be_visible()
        f.set_input_files(
            {
                "name": "example.geojson",
                "mimeType": "application/json",
                "buffer": boundary.read_bytes(),
            }
        )
        expect(btn(p, "Run analysis")).to_be_visible()
        if w > 500 and "offline" not in sys.argv:
            p.get_by_label("Parcel name").fill("Repeat test")
            t = time.monotonic()
            with p.expect_response("**/api/analyze", timeout=75000) as r:
                btn(p, "Run analysis").click()
            print(
                "Real analysis",
                r.value.status,
                time.monotonic() - t,
                r.value.text()[:230],
            )
            assert r.value.ok and abs(r.value.json()["series"][-1] - 126.28889) < 0.001
            expect(p.get_by_role("heading", name="Repeat test")).to_be_visible()
            with p.expect_response(
                "**/api/analyze?layer=vegetation", timeout=65000
            ) as v:
                btn(p, "Check vegetation").click()
            print("Sentinel", v.value.status, v.value.text()[:180])
            assert v.value.ok and abs(v.value.json()["ndvi"] - 0.811805) < 0.001
        else:
            btn(p, "Cancel").click()
        p.get_by_role("link", name="Method", exact=True).first.click()
        expect(
            p.get_by_role("heading", name="What the map can tell you")
        ).to_be_visible()
        assert not errs, errs
        print("passed", w)
        p.close()
    b.close()
