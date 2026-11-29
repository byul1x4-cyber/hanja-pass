#!/usr/bin/env python3
"""서당 전체 흐름 검증: 새 과정 → 수업 허브 → 훑어보기 → 플래시카드 → 확인 퀴즈 → 완료."""
import http.server, socketserver, threading, functools, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8784
OUT = os.path.join(ROOT, "preview", "v3")
os.makedirs(OUT, exist_ok=True)

from playwright.sync_api import sync_playwright

h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(("127.0.0.1", PORT), h)
threading.Thread(target=httpd.serve_forever, daemon=True).start()

errs = []
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
    pg = ctx.new_page()
    pg.on("console", lambda m: errs.append("console:" + m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errs.append("pageerror:" + str(e)))
    pg.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
    pg.wait_for_timeout(800)

    pg.evaluate("HP.go('course-new')")
    pg.wait_for_timeout(500)
    pg.click('.opt[data-g="split"][data-v="perday"]')
    pg.wait_for_timeout(200)
    pg.fill("#csPerDay", "10")
    pg.dispatch_event("#csPerDay", "input")
    pg.wait_for_timeout(300)
    print("preview:", pg.inner_text("#csPreview").replace("\n", " "))
    pg.click('.opt[data-g="order"][data-v="grade"]')
    pg.wait_for_timeout(200)
    pg.screenshot(path=f"{OUT}/01-course-new.png", full_page=True)
    pg.click("#csStart")
    pg.wait_for_timeout(700)
    print("hash:", pg.evaluate("location.hash"))
    print("seodang:", pg.inner_text("#view").replace("\n", " | ")[:220])
    pg.screenshot(path=f"{OUT}/02-seodang-course.png")

    pg.click("#sdStart")
    pg.wait_for_timeout(600)
    print("hub:", pg.inner_text("#view").replace("\n", " | ")[:260])
    pg.screenshot(path=f"{OUT}/03-lesson-hub.png")
    print("step classes:", pg.eval_on_selector_all(".ls-step", "els=>els.map(e=>e.className)"))

    pg.click('.ls-step[data-p="browse"]')
    pg.wait_for_timeout(600)
    print("browse:", pg.inner_text("#view").replace("\n", " | ")[:160])
    pg.screenshot(path=f"{OUT}/04-browse.png")
    pg.click("#lsNext")
    pg.wait_for_timeout(900)
    print("flash:", pg.inner_text("#fPos") if pg.query_selector("#fPos") else "NONE")
    pg.screenshot(path=f"{OUT}/05-flash.png")
    # 카드 전부 알아요로 (세션 10자)
    for _ in range(12):
        if not pg.query_selector('[data-s="known"]'):
            break
        pg.click('[data-s="known"]')
        pg.wait_for_timeout(180)
    pg.wait_for_timeout(400)
    pg.screenshot(path=f"{OUT}/06-flash-done.png")
    print("flash done text:", pg.inner_text("#view").replace("\n", " | ")[:120])
    pg.click("#fDone")
    pg.wait_for_timeout(700)
    print("quiz:", pg.inner_text("#view").replace("\n", " | ")[:200])
    pg.screenshot(path=f"{OUT}/07-quiz.png")
    # 정답 찾아 클릭
    qn = 0
    while pg.query_selector("#lqOpts") and qn < 15:
        pg.evaluate("""() => {
          const body = document.querySelector('#lqBody');
          const opts = [...body.querySelectorAll('.qopt')];
          // 아무거나 첫 번째 클릭
          if (opts[0]) opts[0].click();
        }""")
        pg.wait_for_timeout(180)
        nxt = pg.query_selector("#lqNext")
        if nxt:
            nxt.click()
            pg.wait_for_timeout(200)
        qn += 1
    pg.wait_for_timeout(600)
    print("quiz end:", pg.inner_text("#view").replace("\n", " | ")[:220])
    pg.screenshot(path=f"{OUT}/08-quiz-end.png")
    print("course state:", pg.evaluate("JSON.stringify({done:HP.state.course.done, prog:HP.state.course.prog, streak:HP.state.course.streak, last:HP.state.course.lastDate})"))
    pg.click("#lqDone")
    pg.wait_for_timeout(700)
    print("after:", pg.inner_text("#view").replace("\n", " | ")[:260])
    pg.screenshot(path=f"{OUT}/09-seodang-progress.png")

    # 선택 수련: 2과 쓰기 연습
    pg.evaluate("HP.go('lesson?i=1')")
    pg.wait_for_timeout(500)
    pg.click('.ls-step[data-p="write"]')
    pg.wait_for_timeout(2200)
    print("write:", pg.inner_text("#wPos") if pg.query_selector("#wPos") else "NONE")
    pg.screenshot(path=f"{OUT}/10-lesson-write.png")
    pg.click("#wQuit")
    pg.wait_for_timeout(600)
    print("back to hub:", pg.evaluate("location.hash"))

    print("ERRORS", len(errs))
    for e in errs[:8]:
        print("  ", e)
    b.close()
httpd.shutdown()
