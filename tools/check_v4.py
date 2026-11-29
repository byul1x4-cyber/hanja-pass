#!/usr/bin/env python3
"""태블릿·시험 모드·카메라 OCR 검증."""
import http.server, socketserver, threading, functools, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8785
OUT = os.path.join(ROOT, "preview", "v4")
os.makedirs(OUT, exist_ok=True)
from playwright.sync_api import sync_playwright

h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(("127.0.0.1", PORT), h)
threading.Thread(target=httpd.serve_forever, daemon=True).start()

errs = []
with sync_playwright() as p:
    b = p.chromium.launch()
    # ── 태블릿 ──
    ctx = b.new_context(viewport={"width": 834, "height": 1112}, device_scale_factor=2)
    pg = ctx.new_page()
    pg.on("console", lambda m: errs.append("console:" + m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errs.append("pageerror:" + str(e)))
    pg.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
    pg.wait_for_timeout(900)
    pg.screenshot(path=f"{OUT}/tab-home.png")
    pg.evaluate("HP.go('seodang')")
    pg.wait_for_timeout(500)
    pg.screenshot(path=f"{OUT}/tab-seodang.png")
    pg.evaluate("HP.go('write')")
    pg.wait_for_timeout(500)
    pg.click('[data-x="start"]')
    pg.wait_for_timeout(2500)
    pg.screenshot(path=f"{OUT}/tab-write.png")
    m = pg.evaluate("""() => {
      const st = document.querySelector('#wpStage').getBoundingClientRect();
      const acts = document.querySelector('#wActs').getBoundingClientRect();
      return {stage: Math.round(st.width), bottom: Math.round(acts.bottom), vh: window.innerHeight,
              scrollable: document.scrollingElement.scrollHeight > window.innerHeight + 1};
    }""")
    print("tablet write:", m)
    pg.evaluate("HP.go('flash')")
    pg.wait_for_timeout(500)
    pg.screenshot(path=f"{OUT}/tab-flash-picker.png")
    pg.click('[data-x="start"]')
    pg.wait_for_timeout(600)
    pg.screenshot(path=f"{OUT}/tab-flash.png")
    ctx.close()

    # ── 모바일: 시험 모드(탭 숨김)·퀴즈 문항수 · OCR ──
    ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
    pg = ctx.new_page()
    pg.on("console", lambda m: errs.append("console:" + m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errs.append("pageerror:" + str(e)))
    pg.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
    pg.wait_for_timeout(800)
    pg.evaluate("HP.settings().quizCount=30;HP.save();HP.go('run?quiz=reading')")
    pg.wait_for_timeout(2200)
    print("exam tabbar visible:", pg.is_visible("#tabbar"))
    print("quiz q:", pg.evaluate("document.querySelector('.qhead') && document.querySelector('.qhead').textContent"))
    pg.screenshot(path=f"{OUT}/exam-run.png")

    # OCR: 한자 이미지를 만들어 업로드
    pg.evaluate("HP.go('search')")
    pg.wait_for_timeout(400)
    pg.evaluate("""() => {
      const d = document.createElement('div');
      d.id = 'ocrsrc';
      d.style.cssText = 'position:fixed;left:0;top:0;width:420px;height:420px;background:#fff;color:#111;font-family:serif;font-size:300px;line-height:420px;text-align:center;z-index:99999';
      d.textContent = '學校';
      document.body.appendChild(d);
    }""")
    pg.wait_for_timeout(500)
    pg.screenshot(path=f"{OUT}/ocr-source.png", clip={"x": 0, "y": 0, "width": 420, "height": 420})
    el = pg.query_selector("#ocrsrc")
    el.screenshot(path=f"{OUT}/ocr-hanja.png")
    pg.evaluate("document.getElementById('ocrsrc').remove()")
    pg.click('.segbar button[data-t="cam"]')
    pg.wait_for_timeout(300)
    pg.set_input_files("#fAlbum", f"{OUT}/ocr-hanja.png")
    pg.wait_for_timeout(2000)
    print("ocr msg:", pg.inner_text("#camMsg"))
    for _ in range(40):
        pg.wait_for_timeout(1500)
        txt = pg.inner_text("#camMsg")
        if "찾았" in txt or "못했" in txt or "쓸 수 없" in txt:
            break
    print("ocr result msg:", pg.inner_text("#camMsg"))
    print("ocr cells:", pg.eval_on_selector_all("#camOut .hcell b", "els=>els.map(e=>e.textContent)"))
    pg.screenshot(path=f"{OUT}/ocr-result.png")

    print("ERRORS", len(errs))
    for e in errs[:8]:
        print("  ", e)
    b.close()
httpd.shutdown()
