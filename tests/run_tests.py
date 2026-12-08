"""
LeonidaGuide browser test suite (optional — not needed to run the site).

Serves the repository under /LeonidaGuide/ (the same sub-path GitHub Pages uses)
and drives it in headless Chromium with Playwright, using the synthetic data in
tests/fixtures/ (clearly-labelled fake markers + a generated test image).

    pip install playwright && python -m playwright install chromium
    python tests/run_tests.py            # or: CHROME=/path/to/chrome python tests/run_tests.py
"""
import functools, http.server, json, os, pathlib, sys, threading, tempfile
from playwright.sync_api import sync_playwright

REPO = pathlib.Path(__file__).resolve().parent.parent
PORT = 8799
BASE = f"http://127.0.0.1:{PORT}/{REPO.name}/"
FIX = "?dataset=tests/fixtures&map=tests/fixtures/test-map.png"
SHOTS = pathlib.Path(os.environ.get("SHOTS", tempfile.gettempdir())) / "leonidaguide-shots"
SHOTS.mkdir(parents=True, exist_ok=True)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


srv = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), functools.partial(Quiet, directory=str(REPO.parent)))
threading.Thread(target=srv.serve_forever, daemon=True).start()

results = []


def check(name, cond, detail=""):
    results.append((name, bool(cond), detail))
    print(f"{'PASS' if cond else 'FAIL'}  {name}{('  — ' + str(detail)) if detail and not cond else ''}")


def ready(pg, url):
    pg.goto(url)
    pg.wait_for_selector("body.ready", timeout=15000)
    pg.wait_for_timeout(400)


def js(pg, code):
    return pg.evaluate(code)


launch = {"args": ["--no-sandbox"]}
if os.environ.get("CHROME"):
    launch["executable_path"] = os.environ["CHROME"]

with sync_playwright() as p:
    browser = p.chromium.launch(**launch)
    ctx = browser.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True)
    pg = ctx.new_page()
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)))

    # ---------- placeholder when no map image ----------
    ready(pg, BASE)
    check("placeholder shown when map image is missing", pg.is_visible("#map-placeholder"))
    check("unplaced real markers reported in sidebar", "listed but not placed" in pg.inner_text("[data-visible-hint]"))
    pg.click("[data-act=dismiss-ph]")
    check("placeholder can be dismissed", not pg.is_visible("#map-placeholder"))

    # ---------- fixture dataset + replacement image ----------
    ready(pg, BASE + FIX)
    dims = js(pg, "[LeonidaGuide.engine.width, LeonidaGuide.engine.height, LeonidaGuide.engine.hasImage]")
    check("replacement image loads and size is auto-detected", dims == [4096, 3072, True], dims)
    check("placeholder hidden when image exists", not pg.is_visible("#map-placeholder"))
    total = js(pg, "LeonidaGuide.data.markers.filter(m => m.placed).length")
    check("fixture markers loaded", total > 1000, total)
    check("markers without coordinates are listed but not drawn", js(pg, "LeonidaGuide.data.markers.filter(m => !m.placed).length") == 3 and js(pg, "LeonidaGuide.layer.onMap.size") == total)
    dom_markers = js(pg, "document.querySelectorAll('.leaflet-marker-icon').length")
    check("clustering keeps DOM small at overview zoom", dom_markers < 300, dom_markers)

    # ---------- coordinates ----------
    rt = js(pg, "(() => { const e = LeonidaGuide.engine; const ll = e.toLatLng(1234, 567); return e.toImageXY(ll); })()")
    check("pixel ↔ map coordinate round-trip", rt == {"x": 1234, "y": 567}, rt)

    # ---------- navigation ----------
    z0 = js(pg, "LeonidaGuide.engine.map.getZoom()")
    pg.click("[data-map=zoom-in]"); pg.wait_for_timeout(450)
    z1 = js(pg, "LeonidaGuide.engine.map.getZoom()")
    check("zoom-in button", z1 > z0, (z0, z1))
    pg.click("[data-map=zoom-out]"); pg.wait_for_timeout(450)
    check("zoom-out button", js(pg, "LeonidaGuide.engine.map.getZoom()") < z1)
    pg.mouse.move(900, 450); pg.mouse.wheel(0, -400); pg.wait_for_timeout(600)
    check("mouse-wheel zoom", js(pg, "LeonidaGuide.engine.map.getZoom()") > z0)
    zb = js(pg, "LeonidaGuide.engine.map.getZoom()")
    pg.mouse.dblclick(900, 450); pg.wait_for_timeout(600)
    check("double-click zoom", js(pg, "LeonidaGuide.engine.map.getZoom()") > zb)
    c0 = js(pg, "LeonidaGuide.engine.map.getCenter()")
    pg.mouse.move(900, 450); pg.mouse.down(); pg.mouse.move(700, 350, steps=8); pg.mouse.up(); pg.wait_for_timeout(300)
    c1 = js(pg, "LeonidaGuide.engine.map.getCenter()")
    check("click-and-drag pans the map", abs(c0["lng"] - c1["lng"]) > 1, (c0, c1))
    pg.click("[data-map=reset]"); pg.wait_for_timeout(700)
    check("reset view returns to fit zoom", abs(js(pg, "LeonidaGuide.engine.map.getZoom() - LeonidaGuide.engine.fitZoom")) < 0.3)

    # ---------- search → marker ----------
    pg.fill("#marker-search", "fixture alpha"); pg.wait_for_timeout(250)
    check("search returns results", pg.is_visible("#search-results .sr-item"))
    pg.keyboard.press("Enter"); pg.wait_for_timeout(1800)
    check("search opens info panel", pg.is_visible("#info-panel") and "Fixture Alpha" in pg.inner_text("#panel-title"))
    sel = js(pg, "document.querySelector('.lg-marker.is-selected') !== null")
    check("selected marker highlighted on map", sel)
    # marker element sits exactly at its data coordinate
    off = js(pg, """(() => { const e = LeonidaGuide.engine, m = LeonidaGuide.data.markerById.get('test-0001');
        const p = e.map.latLngToContainerPoint(e.toLatLng(m.x, m.y));
        const r = document.querySelector('.lg-marker.is-selected').getBoundingClientRect();
        const mr = document.getElementById('map').getBoundingClientRect();
        return Math.hypot((r.left + r.width/2) - (mr.left + p.x), (r.top + 44) - (mr.top + p.y)); })()""")
    check("marker anchored at its coordinates", off < 4, off)
    check("panel shows video card + link", pg.is_visible("#info-panel .video-card") and pg.is_visible("#info-panel .link-row"))

    # ---------- completion ----------
    pg.click("#info-panel .check-big"); pg.wait_for_timeout(250)
    check("completion checkbox updates counters", pg.inner_text("[data-count=done]") == "1")
    check("completed marker gets distinct icon", js(pg, "!!document.querySelector('.lg-marker.is-done')"))
    check("status pill shows Completed", pg.text_content("[data-status]") == "Completed")
    pg.fill("#panel-notes", "Remember the parachute"); pg.wait_for_timeout(700)
    ready(pg, BASE + FIX + "#/map/test-0001"); pg.wait_for_timeout(1500)
    check("progress survives reload", pg.inner_text("[data-count=done]") == "1")
    check("notes survive reload", pg.input_value("#panel-notes") == "Remember the parachute")
    check("deep link opens marker panel", "Fixture Alpha" in pg.inner_text("#panel-title"))
    pg.click("#info-panel .check-big"); pg.wait_for_timeout(200)
    check("completion can be undone", pg.inner_text("[data-count=done]") == "0")
    pg.click("#info-panel .check-big"); pg.wait_for_timeout(200)
    pg.click("[data-act=close]"); pg.wait_for_timeout(300)
    check("panel closes", not pg.is_visible("#info-panel"))

    # ---------- visibility ----------
    on_map = lambda: js(pg, "LeonidaGuide.layer.onMap.size")
    loc_n = js(pg, "LeonidaGuide.data.markers.filter(m => m.category==='locations').length")
    pg.click(".cat[data-cat=locations] .eye-btn"); pg.wait_for_timeout(200)
    check("hide category removes its markers", on_map() == total - loc_n, (on_map(), total, loc_n))
    pg.click(".cat[data-cat=locations] .cat-expand")
    pg.click(".cat[data-cat=locations] .sub-toggle >> nth=0"); pg.wait_for_timeout(200)
    check("show single subcategory", 0 < on_map() - (total - loc_n) < loc_n)
    pg.click("[data-quick=show-all]"); pg.wait_for_timeout(200)
    check("Show All quick filter", on_map() == total)
    pg.click(".quick[data-quick=completed]"); pg.wait_for_timeout(200)
    check("Completed quick filter", on_map() == 1, on_map())
    pg.click(".quick[data-quick=incomplete]"); pg.wait_for_timeout(200)
    check("Incomplete quick filter", on_map() == total - 1)
    pg.click(".quick[data-quick='group:vehicles']"); pg.wait_for_timeout(200)
    veh = js(pg, "LeonidaGuide.data.markers.filter(m => ['vehicles','standout-vehicles'].includes(m.category)).length")
    check("Vehicles quick filter", on_map() == veh, (on_map(), veh))
    check("active quick filter highlighted", js(pg, "document.querySelector('.quick.active')?.dataset.quick") == "group:vehicles")
    pg.click(".quick[data-quick=hide-all]"); pg.wait_for_timeout(200)
    check("Hide All quick filter", on_map() == 0)
    for g in ["collectibles", "activities", "locations", "exploration"]:
        pg.click(f".quick[data-quick='group:{g}']"); pg.wait_for_timeout(120)
        check(f"{g} quick filter shows markers", on_map() > 0)

    # ---------- custom filter ----------
    pg.click("[data-act=create-filter]")
    pg.fill(".modal input[name=name]", "Cards only")
    pg.check(".modal [data-cfcat=collectible-cards]")
    pg.click(".modal button[type=submit]"); pg.wait_for_timeout(250)
    cards = js(pg, "LeonidaGuide.data.markers.filter(m => m.category==='collectible-cards').length")
    check("custom filter saved and applied", on_map() == cards and pg.is_visible(".custom-chip"), (on_map(), cards))
    ready(pg, BASE + FIX)
    check("custom filter survives reload", "Cards only" in pg.inner_text("[data-custom]"))
    check("filter visibility survives reload", on_map() == cards)
    pg.click("[data-quick=show-all]")
    pg.click(".custom-apply"); pg.wait_for_timeout(150)
    check("saved custom filter re-applies", on_map() == cards)
    pg.click(".custom-del"); pg.wait_for_timeout(150)
    check("custom filter deletes", not pg.is_visible(".custom-chip"))
    pg.click("[data-quick=show-all]")

    # ---------- search by category ----------
    pg.click("[data-quick=hide-all]")
    pg.fill("#marker-search", "stunt jumps"); pg.wait_for_timeout(250)
    pg.click("#search-results .sr-item >> nth=0"); pg.wait_for_timeout(900)
    check("category search result shows that category", on_map() > 0 and js(pg, "LeonidaGuide.layer.onMap.size") == js(pg, "LeonidaGuide.data.markers.filter(m=>m.category==='stunts'&&m.subcategory==='stunt-jumps').length"))
    pg.click("[data-quick=show-all]")

    # ---------- locate ----------
    pg.click("[data-map=locate]"); pg.wait_for_timeout(800)
    check("locate button fits visible markers", not errors, errors[-1:] if errors else "")

    # ---------- nav drawer ----------
    pg.click(".sidebar .menu-btn"); pg.wait_for_timeout(300)
    check("navigation drawer opens", pg.is_visible("#nav-drawer"))
    check("drawer lists all 7 sections", js(pg, "document.querySelectorAll('.drawer-nav a').length") == 7)
    pg.click(".drawer-nav a[data-route=tracker]"); pg.wait_for_timeout(300)

    # ---------- tracker ----------
    check("tracker page renders", pg.is_visible("#page-tracker") and "100% Completion Tracker" in pg.text_content("#page-tracker h1"))
    nreq = js(pg, "document.querySelectorAll('#page-tracker .req').length")
    check("tracker lists in-game requirements", nreq == 35, nreq)
    check("tracker labelled as estimate", "Estimated" in pg.text_content(".ring-text"))
    pg.click("[data-req=stunts-completed] [data-act=req-inc]"); pg.wait_for_timeout(100)
    pg.click("[data-req=stunts-completed] [data-act=req-inc]"); pg.wait_for_timeout(100)
    pg.fill("[data-req=vaults-hit] input[type=number]", "5"); pg.keyboard.press("Tab"); pg.wait_for_timeout(150)
    pg.click("[data-req=video-games-played] .req-check"); pg.wait_for_timeout(150)
    check("tracker counters update", "2" in pg.inner_text("[data-req=stunts-completed] .req-value") and "5" in pg.inner_text("[data-req=vaults-hit] .req-value"))
    check("tracker checkbox completes requirement", "4 / 4" in pg.inner_text("[data-req=video-games-played] .req-value"))
    pg.fill("[data-req=vaults-hit] input[type=number]", "999"); pg.keyboard.press("Tab"); pg.wait_for_timeout(150)
    check("tracker clamps to the in-game total", "8 / 8" in pg.inner_text("[data-req=vaults-hit] .req-value"))
    pct = pg.inner_text("[data-overall]")
    ready(pg, BASE + FIX + "#/tracker")
    check("tracker values survive reload", pg.inner_text("[data-overall]") == pct and pct != "0%", pct)
    pg.click(".tab[data-view=done]"); pg.wait_for_timeout(150)
    check("tracker Completed tab", js(pg, "document.querySelectorAll('#page-tracker .req').length") == 2)
    pg.screenshot(path=str(SHOTS / "tracker.png"), full_page=False)

    # ---------- guides ----------
    for route in ["collectibles", "activities", "stunts-racing", "vehicles"]:
        pg.click(f".topnav a[data-route={route}]"); pg.wait_for_timeout(300)
        check(f"{route} guide renders entries", js(pg, "document.querySelectorAll('#page-guide .entry').length") > 0)
    pg.click(".topnav a[data-route=collectibles]"); pg.wait_for_timeout(300)
    pg.screenshot(path=str(SHOTS / "guide.png"))
    first = js(pg, "document.querySelector('#page-guide [data-act=entry-done]').dataset.id")
    pg.click("#page-guide .entry .check-big >> nth=0"); pg.wait_for_timeout(200)
    check("guide checkbox marks entry complete", js(pg, f"document.querySelector('[data-act=entry-done][data-id=\"{first}\"]').checked"))
    pg.click(f"#page-guide [data-act=map][data-id=\"{first}\"]"); pg.wait_for_timeout(1800)
    check("guide 'View on map' opens the marker", pg.is_visible("#view-map") and pg.is_visible("#info-panel") and js(pg, "LeonidaGuide.panel.id") == first)
    check("guide completion reflected on map", pg.text_content("[data-status]") == "Completed")

    # ---------- settings: export / reset / import ----------
    ready(pg, BASE + FIX + "#/settings")
    pg.screenshot(path=str(SHOTS / "settings.png"), full_page=True)
    with pg.expect_download() as dl:
        pg.click("[data-act=export]")
    path = dl.value.path()
    exported = json.loads(pathlib.Path(path).read_text())
    check("export produces LeonidaGuide JSON", exported.get("app") == "LeonidaGuide" and exported["progress"]["completed"].get("test-0001"))
    pg.click("[data-act=reset-progress]"); pg.click(".modal [data-act=cancel]")
    check("reset asks for confirmation (cancel keeps data)", js(pg, "LeonidaGuide.data.markers.filter(m=>1).length") and json.loads(js(pg, "localStorage.getItem('leonidaguide:v1:progress')"))["completed"].get("test-0001"))
    pg.click("[data-act=reset-progress]"); pg.click(".modal [data-act=ok]"); pg.wait_for_timeout(200)
    check("reset clears progress", not any(json.loads(js(pg, "localStorage.getItem('leonidaguide:v1:progress')"))["completed"].values()))
    pg.set_input_files("[data-act=import]", path); pg.wait_for_timeout(200)
    pg.click(".modal [data-act=ok]"); pg.wait_for_timeout(300)
    check("import restores progress", json.loads(js(pg, "localStorage.getItem('leonidaguide:v1:progress')"))["completed"].get("test-0001") is True)
    bad = pathlib.Path(tempfile.gettempdir()) / "bad.json"; bad.write_text("{not json")
    pg.set_input_files("[data-act=import]", str(bad)); pg.wait_for_timeout(300)
    check("import rejects invalid files", "not valid JSON" in pg.inner_text("#toasts"))
    pg.click(".theme-opt:has(input[value=midnight])"); pg.wait_for_timeout(100)
    check("theme setting applies", js(pg, "document.documentElement.dataset.theme") == "midnight")
    pg.click(".theme-opt:has(input[value=vice])")
    pg.click(".switch-row:has([data-setting=showCompleted])"); pg.wait_for_timeout(100)
    check("'show completed' setting hides completed markers", js(pg, "LeonidaGuide.layer.onMap.size") == total - js(pg, "LeonidaGuide.progress?1:1") * js(pg, "Object.values(JSON.parse(localStorage.getItem('leonidaguide:v1:progress')).completed).filter(Boolean).length"))
    pg.click(".switch-row:has([data-setting=showCompleted])")
    pg.click(".switch-row:has([data-setting=coordinatePicker])"); pg.wait_for_timeout(100)
    pg.select_option("[data-setting=defaultZoomOffset]", "1")
    pg.click("[data-act=reset-view]")
    pg.click(".topnav a[data-route=map]"); pg.wait_for_timeout(500)
    check("default zoom setting used by reset", abs(js(pg, "LeonidaGuide.engine.map.getZoom() - LeonidaGuide.engine.fitZoom") - 1) < 0.3)
    check("coordinate picker button appears", pg.is_visible("[data-map=picker]"))
    pg.click("[data-map=picker]")
    pg.mouse.click(900, 450); pg.wait_for_timeout(300)
    check("coordinate picker shows x/y popup", pg.is_visible(".picker-pop"))
    pg.screenshot(path=str(SHOTS / "picker.png"))
    pg.click("[data-map=picker]")

    # ---------- placement tool ----------
    pg.click(".topnav a[data-route=settings]") if pg.is_visible(".topnav") else None
    ready(pg, BASE + FIX + "#/settings")
    pg.click(".switch-row:has([data-setting=placementTool])"); pg.wait_for_timeout(100)
    pg.click(".topnav a[data-route=map]"); pg.wait_for_timeout(500)
    check("placement button appears", pg.is_visible("[data-map=place]"))
    pg.click("[data-map=place]"); pg.wait_for_timeout(200)
    check("placement panel lists unplaced locations", js(pg, "document.querySelectorAll('.pl-item').length") == 3)
    pg.click(".pl-item >> nth=0"); pg.wait_for_timeout(150)
    check("picking a location arms the map", pg.is_visible(".pl-active"))
    pg.mouse.click(1000, 500); pg.wait_for_timeout(400)
    placed = js(pg, "(() => { const m = LeonidaGuide.data.markerById.get('test-unplaced-1'); return [m.placed, m.x, m.y]; })()")
    check("clicking the map places the marker", placed[0] is True and placed[1] is not None, placed)
    check("placed marker drawn on the map", js(pg, "LeonidaGuide.layer.onMap.has('test-unplaced-1')"))
    check("tool advances to the next location", js(pg, "LeonidaGuide.placer.activeId") == "test-unplaced-2")
    with pg.expect_download() as dl2:
        pg.click("[data-pl=download]")
    out = json.loads(pathlib.Path(dl2.value.path()).read_text())
    got = [m for m in out["markers"] if m["id"] == "test-unplaced-1"][0]
    check("download contains the new coordinates", got.get("x") == placed[1] and got.get("y") == placed[2] and dl2.value.suggested_filename == "markers.json", got)
    ready(pg, BASE + FIX)
    check("placement drafts survive reload", js(pg, "LeonidaGuide.layer.onMap.has('test-unplaced-1')"))
    pg.click("[data-map=place]"); pg.click("[data-pl=discard]"); pg.click(".modal [data-act=ok]"); pg.wait_for_timeout(300)
    check("discard drafts reverts placement", js(pg, "!LeonidaGuide.data.markerById.get('test-unplaced-1').placed && !LeonidaGuide.layer.onMap.has('test-unplaced-1')"))
    pg.click("[data-pl=close]")
    pg.fill("#marker-search", "unplaced fixture 3"); pg.wait_for_timeout(250); pg.keyboard.press("Enter"); pg.wait_for_timeout(500)
    check("unplaced marker still opens from search", "Not placed on the map yet" in pg.inner_text("#info-panel"))
    pg.click("#info-panel [data-act=close]")

    # ---------- back button ----------
    pg.click(".nav-back"); pg.wait_for_timeout(400)
    check("back button navigates back", "#/settings" in pg.url or pg.is_visible("#nav-drawer"))

    check("no uncaught page errors (desktop)", not errors, errors[:3])

    # ---------- mobile / touch ----------
    m = browser.new_context(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True, device_scale_factor=2)
    mp = m.new_page()
    merrors = []
    mp.on("pageerror", lambda e: merrors.append(str(e)))
    ready(mp, BASE + FIX)
    sb = mp.evaluate("document.querySelector('#sidebar').getBoundingClientRect().right")
    check("mobile: sidebar starts off-screen", sb <= 0, sb)
    mp.tap(".mobile-cats"); mp.wait_for_timeout(400)
    check("mobile: categories panel slides in", mp.evaluate("document.querySelector('#sidebar').getBoundingClientRect().left") >= 0)
    mp.screenshot(path=str(SHOTS / "mobile-sidebar.png"))
    mp.tap(".sb-close"); mp.wait_for_timeout(400)
    # touch drag
    cdp = m.new_cdp_session(mp)
    def touch(kind, pts):
        cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [{"x": x, "y": y, "id": i} for i, (x, y) in enumerate(pts)]})
    c0 = mp.evaluate("LeonidaGuide.engine.map.getCenter()")
    touch("touchStart", [(200, 500)])
    for i in range(1, 9):
        touch("touchMove", [(200 - i * 12, 500 - i * 8)]); mp.wait_for_timeout(16)
    touch("touchEnd", []); mp.wait_for_timeout(400)
    c1 = mp.evaluate("LeonidaGuide.engine.map.getCenter()")
    check("touch drag pans the map", abs(c0["lng"] - c1["lng"]) > 1, (c0, c1))
    z0 = mp.evaluate("LeonidaGuide.engine.map.getZoom()")
    touch("touchStart", [(180, 480), (220, 520)])
    for i in range(1, 11):
        touch("touchMove", [(180 - i * 10, 480 - i * 10), (220 + i * 10, 520 + i * 10)]); mp.wait_for_timeout(16)
    touch("touchEnd", []); mp.wait_for_timeout(600)
    check("pinch-to-zoom zooms in", mp.evaluate("LeonidaGuide.engine.map.getZoom()") > z0, (z0, mp.evaluate("LeonidaGuide.engine.map.getZoom()")))
    mp.fill("#marker-search", "fixture alpha")
    mp.evaluate("document.body.classList.add('sidebar-open')"); mp.wait_for_timeout(300)
    mp.fill("#marker-search", "fixture alpha"); mp.wait_for_timeout(300)
    mp.tap("#search-results .sr-item >> nth=0"); mp.wait_for_timeout(1800)
    check("mobile: marker opens as bottom sheet", mp.is_visible("#info-panel") and mp.evaluate("document.querySelector('#info-panel').getBoundingClientRect().bottom") >= 843)
    mp.screenshot(path=str(SHOTS / "mobile-panel.png"))
    mp.tap("#info-panel [data-act=close]"); mp.wait_for_timeout(300)
    ready(mp, BASE + FIX + "#/tracker")
    mp.screenshot(path=str(SHOTS / "mobile-tracker.png"))
    check("mobile: tracker usable", mp.is_visible("[data-req=stunts-completed] [data-act=req-inc]"))
    check("no uncaught page errors (mobile)", not merrors, merrors[:3])
    browser.close()

srv.shutdown()
failed = [r for r in results if not r[1]]
print(f"\n{len(results) - len(failed)}/{len(results)} checks passed. Screenshots: {SHOTS}")
sys.exit(1 if failed else 0)
