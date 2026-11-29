#!/usr/bin/env python3
"""설정 세부(백업 복원·자동재생 시간·읽어주기·글꼴)와 탭 이동 검증."""
import http.server, socketserver, threading, functools, os, json

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8796
OUT = os.path.join(ROOT, "preview", "v5")
os.makedirs(OUT, exist_ok=True)
from playwright.sync_api import sync_playwright

h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(("127.0.0.1", PORT), h)
threading.Thread(target=httpd.serve_forever, daemon=True).start()

errs = []
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, device_scale_factor=2, accept_downloads=True)
    pg = ctx.new_page()
    pg.on("console", lambda m: errs.append("console:" + m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errs.append("pageerror:" + str(e)))
    pg.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
    pg.wait_for_timeout(800)

    # 탭 이동
    pg.click('#tabbar a[data-tab="seodang"]')
    pg.wait_for_timeout(500)
    print("tab seodang:", pg.evaluate("location.hash"), "| active:", pg.eval_on_selector_all("#tabbar a.active span", "e=>e.map(x=>x.textContent)"))
    pg.click('#tabbar a[data-tab="free"]')
    pg.wait_for_timeout(500)
    print("tab free:", pg.evaluate("location.hash"))
    pg.click('#tabbar a[data-tab="settings"]')
    pg.wait_for_timeout(500)
    print("tab settings:", pg.evaluate("location.hash"))

    # 글꼴 고딕 → 스크린샷 비교
    pg.click('[data-act="font"]')
    pg.wait_for_timeout(300)
    pg.click('.fontrow[data-f="sans"]')
    pg.wait_for_timeout(500)
    pg.evaluate("HP.go('list')")
    pg.wait_for_timeout(700)
    pg.screenshot(path=f"{OUT}/gothic-list.png")
    pg.evaluate("HP.settings().font='serif';HP.save();HP.applyFont();HP.render()")
    pg.wait_for_timeout(500)
    pg.screenshot(path=f"{OUT}/serif-list.png")

    # 플래시 자동재생 시간(1초/1초) 반영
    pg.evaluate("HP.settings().flashFront=1;HP.settings().flashBack=1;HP.save();HP.go('flash')")
    pg.wait_for_timeout(600)
    pg.click('[data-x="start"]')
    pg.wait_for_timeout(600)
    pg.click("#fAuto")
    pg.wait_for_timeout(1300)
    p1 = pg.inner_text("#fPos")
    flipped = pg.evaluate("document.querySelector('#fCard').classList.contains('flip')")
    pg.wait_for_timeout(1300)
    p2 = pg.inner_text("#fPos")
    print("autoplay:", p1, "flipped:", flipped, "->", p2)
    pg.click("#fQuit")
    pg.wait_for_timeout(500)

    # 백업 → 초기화 → 복원
    pg.evaluate("HP.state.marks['學']=1;HP.save();HP.go('settings')")
    pg.wait_for_timeout(500)
    pg.click('[data-act="backup"]')
    pg.wait_for_timeout(400)
    with pg.expect_download() as dl:
        pg.click('[data-bk="save"]')
    path = os.path.join(OUT, "backup.json")
    dl.value.save_as(path)
    data = json.load(open(path))
    print("backup keys:", sorted(data["state"].keys())[:8], "| marks:", data["state"].get("marks"))
    pg.evaluate("document.querySelector('.dlg-backdrop').remove()")
    pg.wait_for_timeout(200)
    pg.evaluate("HP.state.marks={};HP.save()")
    pg.click('[data-act="backup"]')
    pg.wait_for_timeout(300)
    pg.set_input_files("#bkFile", path)
    pg.wait_for_timeout(900)
    print("restored marks:", pg.evaluate("Object.keys(HP.state.marks)"), "| msg:", pg.inner_text("#bkMsg"))
    pg.screenshot(path=f"{OUT}/backup-restored.png")

    # 읽어주기 토글
    pg.evaluate("document.querySelector('.dlg-backdrop').remove()")
    pg.wait_for_timeout(200)
    pg.click('[data-toggle="speak"]')
    pg.wait_for_timeout(300)
    print("speak:", pg.evaluate("HP.settings().speak"), "|", pg.inner_text('[data-toggle="speak"]').replace("\n", " ") if pg.query_selector('[data-toggle="speak"]') else "")
    pg.click('[data-toggle="speak"]')
    pg.wait_for_timeout(200)

    print("ERRORS", len(errs))
    for e in errs[:6]:
        print("  ", e)
    b.close()
httpd.shutdown()
