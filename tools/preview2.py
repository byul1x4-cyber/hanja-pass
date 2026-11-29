#!/usr/bin/env python3
"""로컬 2차 점검: 검정회 전환·태블릿·MC·쓰기 채점 흐름."""
import http.server, socketserver, threading, functools, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8769
httpd = None

def serve():
    global httpd
    h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", PORT), h)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()

def main():
    from playwright.sync_api import sync_playwright
    serve()
    shot = os.path.join(ROOT, "preview"); os.makedirs(shot, exist_ok=True)
    errs = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = ctx.new_page()
        pg.add_init_script("window.__errs=[];window.addEventListener('error',e=>{window.__errs.push((e.error&&e.error.stack)||e.message)});window.addEventListener('unhandledrejection',e=>{window.__errs.push('REJ '+(e.reason&&e.reason.stack||e.reason))})")
        pg.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle"); pg.wait_for_timeout(900)
        # 검정회 5급
        pg.evaluate("HP.state.org='gj';HP.state.gid='5';HP.save();HP.render();"); pg.wait_for_timeout(700)
        pg.screenshot(path=f"{os.path.join(shot,'20-gj-home.png')}")
        print("GJ CARD:", pg.inner_text(".gradecard").replace("\n", " | "))
        print("GJ LIST:", pg.evaluate("HP.scope().chars.length"), "write", pg.evaluate("HP.writeScope().length"))
        pg.evaluate("HP.go('list')"); pg.wait_for_timeout(500); pg.screenshot(path=f"{os.path.join(shot,'21-gj-list.png')}")
        print("GJ LISTCOUNT:", pg.inner_text("#listCount"))
        # 검정회 모의고사
        pg.evaluate("HP.go('mock')"); pg.wait_for_timeout(400); pg.screenshot(path=f"{os.path.join(shot,'22-gj-mock.png')}")
        print("GJ MOCK:", pg.inner_text(".view").replace("\n", " | ")[:200])
        pg.evaluate("HP.go('run?mock=1')"); pg.wait_for_timeout(1200)
        print("GJ MOCK Q:", pg.inner_text(".qtext").replace("\n", " | ")[:120])
        # 어문회 7급 실제 기출 → 문제목록 → 65번(반의어 MC)
        pg.evaluate("HP.state.org='aw';HP.state.gid='7';HP.save();"); pg.wait_for_timeout(200)
        pg.evaluate("HP.go('run?id=aw-114-7')"); pg.wait_for_timeout(2200)
        pg.evaluate("document.querySelector('#btnList').click()"); pg.wait_for_timeout(700)
        pg.screenshot(path=f"{os.path.join(shot,'23-qlist.png')}")
        pg.evaluate("document.querySelector('[data-jump=\"64\"]').click()"); pg.wait_for_timeout(700)
        pg.screenshot(path=f"{os.path.join(shot,'24-mc.png')}")
        print("MC Q:", pg.inner_text(".qcard").replace("\n", " | ")[:220])
        if pg.query_selector("[data-opt]"):
            pg.evaluate("document.querySelector('[data-opt]').click()"); pg.wait_for_timeout(700)
            pg.screenshot(path=f"{os.path.join(shot,'25-mc-answer.png')}")
            print("MC AFTER:", pg.inner_text(".qcard").replace("\n", " | ")[-160:])
        # 쓰기 시험 3문항 흐름
        pg.evaluate("HP.go('run?write=1&n=3')"); pg.wait_for_timeout(1500)
        pg.screenshot(path=f"{os.path.join(shot,'26-write-q.png')}")
        # 캔버스에 낙서
        box = pg.eval_on_selector(".writer__stage", "el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}}")
        pg.mouse.move(box["x"] + box["w"] * .3, box["y"] + box["h"] * .3)
        pg.mouse.down()
        for k in range(1, 8):
            pg.mouse.move(box["x"] + box["w"] * (.3 + .04 * k), box["y"] + box["h"] * (.3 + .03 * k))
        pg.mouse.up()
        pg.wait_for_timeout(300)
        pg.screenshot(path=f"{os.path.join(shot,'27-write-drawn.png')}")
        pg.evaluate("document.querySelector('#wReveal').click()"); pg.wait_for_timeout(1600)
        pg.screenshot(path=f"{os.path.join(shot,'28-reveal.png')}")
        pg.evaluate("document.querySelector('#done').click()"); pg.wait_for_timeout(700)
        pg.screenshot(path=f"{os.path.join(shot,'29-selfcheck.png')}")
        pg.evaluate("document.querySelector('[data-self=\"1\"]').click()"); pg.wait_for_timeout(900)
        print("AFTER SELF:", pg.inner_text(".qcard").replace("\n", " | ")[:80])
        print("ERRS:", pg.evaluate("window.__errs"))
        pg.close()

        # 태블릿
        ctx2 = b.new_context(viewport={"width": 834, "height": 1112}, device_scale_factor=1)
        pg2 = ctx2.new_page()
        pg2.add_init_script("window.__errs=[];window.addEventListener('error',e=>{window.__errs.push((e.error&&e.error.stack)||e.message)})")
        pg2.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle"); pg2.wait_for_timeout(900)
        pg2.screenshot(path=f"{os.path.join(shot,'30-tablet-home.png')}")
        pg2.evaluate("HP.go('list')"); pg2.wait_for_timeout(600)
        pg2.screenshot(path=f"{os.path.join(shot,'31-tablet-list.png')}")
        print("TABLET ERRS:", pg2.evaluate("window.__errs"))
        b.close()
    httpd.shutdown()

if __name__ == "__main__":
    main()
