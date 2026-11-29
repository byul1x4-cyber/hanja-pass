#!/usr/bin/env python3
"""로컬 4차 점검: 기출 MC/쓰기 문항, 검정회 모의고사 MC, 기록 화면."""
import http.server, socketserver, threading, functools, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8773

def main():
    from playwright.sync_api import sync_playwright
    h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", PORT), h)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    shot = os.path.join(ROOT, "preview")
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = ctx.new_page()
        pg.add_init_script("window.__errs=[];window.addEventListener('error',e=>{window.__errs.push((e.error&&e.error.stack)||e.message)})")
        pg.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle"); pg.wait_for_timeout(700)
        # 8급 기출 MC
        pg.evaluate("HP.state.org='aw';HP.state.gid='8';HP.save();HP.go('run?id=aw-114-8')"); pg.wait_for_timeout(2000)
        pg.evaluate("document.querySelector('#btnList').click()"); pg.wait_for_timeout(500)
        pg.evaluate("document.querySelector('[data-jump=\"10\"]').click()"); pg.wait_for_timeout(600)
        pg.screenshot(path=os.path.join(shot, "50-8-mc.png"))
        print("8 MC:", pg.inner_text(".qcard").replace("\n", " | ")[:200])
        if pg.query_selector("[data-opt]"):
            pg.evaluate("document.querySelector('[data-opt]').click()"); pg.wait_for_timeout(500)
            pg.screenshot(path=os.path.join(shot, "51-8-mc-answer.png"))
            print("8 MC FEEDBACK:", pg.inner_text(".feedback").replace("\n", " | ")[:150])
        # 5급 기출 쓰기 문항
        pg.evaluate("HP.state.gid='5';HP.save();HP.go('run?id=aw-114-5')"); pg.wait_for_timeout(2200)
        pg.evaluate("document.querySelector('#btnList').click()"); pg.wait_for_timeout(500)
        pg.evaluate("document.querySelector('[data-jump=\"82\"]').click()"); pg.wait_for_timeout(700)
        pg.screenshot(path=os.path.join(shot, "52-5-write-q.png"))
        print("5 WRITE:", pg.inner_text(".qcard").replace("\n", " | ")[:200])
        # 검정회 모의고사 MC 확인 (7급 25문항 중 4번쯤)
        pg.evaluate("HP.state.org='gj';HP.state.gid='7';HP.save();HP.go('run?mock=1')"); pg.wait_for_timeout(1600)
        for k in range(8):
            if pg.query_selector("#ansInput"):
                pg.fill("#ansInput", "가")
                pg.evaluate("document.querySelector('#btnSubmit').click()")
            elif pg.query_selector("[data-opt]"):
                break
            pg.wait_for_timeout(700)
        pg.screenshot(path=os.path.join(shot, "53-gj-mock-mc.png"))
        print("GJ MC:", pg.inner_text(".qcard").replace("\n", " | ")[:200])
        print("ERRS:", pg.evaluate("window.__errs")[:3])
        b.close()
    httpd.shutdown()

if __name__ == "__main__":
    main()
