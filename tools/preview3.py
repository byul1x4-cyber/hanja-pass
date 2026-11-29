#!/usr/bin/env python3
"""로컬 3차 점검: 모의고사 끝까지 풀고 결과 화면 확인."""
import http.server, socketserver, threading, functools, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8771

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
        pg.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle"); pg.wait_for_timeout(800)
        pg.evaluate("HP.state.org='aw';HP.state.gid='8';HP.save();HP.render()"); pg.wait_for_timeout(400)
        pg.evaluate("HP.go('run?mock=1')"); pg.wait_for_timeout(1500)
        for step in range(70):
            if pg.query_selector("#btnNext"):
                pg.evaluate("document.querySelector('#btnNext').click()")
            elif pg.query_selector("#ansInput"):
                pg.fill("#ansInput", "테스트")
                pg.evaluate("document.querySelector('#btnSubmit').click()")
            elif pg.query_selector("[data-opt]"):
                pg.evaluate("document.querySelector('[data-opt]').click()")
            pg.wait_for_timeout(220)
            if pg.query_selector(".result"):
                break
        pg.wait_for_timeout(600)
        pg.screenshot(path=os.path.join(shot, "40-result.png"))
        print("RESULT:", pg.inner_text(".result").replace("\n", " | ")[:160])
        print("HAS RESULT:", bool(pg.query_selector(".result")))
        print("ERRS:", pg.evaluate("window.__errs")[:3])
        pg.evaluate("window.scrollTo(0, 900)"); pg.wait_for_timeout(400)
        pg.screenshot(path=os.path.join(shot, "41-result-review.png"))
        b.close()
    httpd.shutdown()

if __name__ == "__main__":
    main()
