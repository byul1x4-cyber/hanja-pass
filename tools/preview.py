#!/usr/bin/env python3
"""로컬 정적 서버 + Playwright 자동 점검 (전 화면)."""
import http.server, socketserver, threading, os, sys, json

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("PORT", "8765"))

def serve():
    handler = functools_partial()
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd

def functools_partial():
    import functools
    return functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)

def main():
    from playwright.sync_api import sync_playwright
    httpd = serve()
    shotdir = os.path.join(ROOT, "preview"); os.makedirs(shotdir, exist_ok=True)
    errors, logs = [], []
    def snap(pg, name):
        pg.wait_for_timeout(400)
        pg.screenshot(path=os.path.join(shotdir, name))
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                            is_mobile=True, has_touch=True)
        pg = ctx.new_page()
        pg.on("console", lambda m: (logs.append(m.type + ": " + m.text), errors.append(m.text) if m.type == "error" else None))
        pg.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
        pg.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
        pg.wait_for_timeout(1200)
        snap(pg, "01-home.png")
        print("HOME:", pg.inner_text(".gradecard").replace("\n", " | "))
        # 급수 변경
        pg.eval_on_selector("#btnGrade", "el=>el.click()")
        snap(pg, "02-grade.png")
        pg.eval_on_selector("[data-gid='5']", "el=>el.click()")
        pg.wait_for_timeout(600)
        snap(pg, "03-home-5.png")
        print("GRADE CARD:", pg.inner_text(".gradecard").replace("\n", " | "))
        # 한자 목록
        pg.evaluate("HP.go('list')"); pg.wait_for_timeout(700); snap(pg, "04-list.png")
        print("LIST:", pg.inner_text("#listCount"))
        pg.evaluate("HP.go('list?f=write')"); pg.wait_for_timeout(600); snap(pg, "05-list-write.png")
        print("WRITE LIST:", pg.inner_text("#listCount"))
        # 상세
        pg.evaluate("HP.openDetail('學')"); pg.wait_for_timeout(1600); snap(pg, "06-detail.png")
        pg.evaluate("document.querySelector('.sheet .x').click()"); pg.wait_for_timeout(400)
        # 플래시카드
        pg.evaluate("HP.go('flash')"); pg.wait_for_timeout(700); snap(pg, "07-flash.png")
        # 쓰기 연습
        pg.evaluate("HP.go('write?c=%E5%AD%B8')"); pg.wait_for_timeout(2200); snap(pg, "08-write.png")
        # 실력확인
        pg.evaluate("HP.go('exam')"); pg.wait_for_timeout(600); snap(pg, "09-exam.png")
        pg.evaluate("HP.go('exam-real')"); pg.wait_for_timeout(600); snap(pg, "10-exam-real.png")
        print("EXAM LIST:", pg.inner_text(".view").replace("\n", " | ")[:220])
        # 실제 기출 시작
        pg.evaluate("document.querySelector('[data-id]').click()"); pg.wait_for_timeout(2000)
        snap(pg, "11-exam-run.png")
        print("EXAM RUN:", pg.inner_text(".qcard").replace("\n", " | ")[:220])
        # 1번 답 입력 후 확인
        if pg.query_selector("#ansInput"):
            pg.fill("#ansInput", "기대")
            pg.eval_on_selector("#btnSubmit", "el=>el.click()")
            pg.wait_for_timeout(1200); snap(pg, "12-exam-feedback.png")
            print("FEEDBACK:", pg.inner_text(".qcard").replace("\n", " | ")[-200:])
        # 모의고사
        pg.evaluate("HP.go('mock')"); pg.wait_for_timeout(600); snap(pg, "13-mock.png")
        pg.evaluate("HP.go('run?mock=1')"); pg.wait_for_timeout(1500); snap(pg, "14-mock-run.png")
        print("MOCK Q:", pg.inner_text(".qtext").replace("\n", " | ")[:160])
        # 쓰기 시험
        pg.evaluate("HP.go('write-exam')"); pg.wait_for_timeout(600); snap(pg, "15-write-exam.png")
        pg.evaluate("HP.go('run?write=1&n=10')"); pg.wait_for_timeout(1600); snap(pg, "16-write-run.png")
        print("WRITE Q:", pg.inner_text(".qcard").replace("\n", " | ")[:160])
        # 기록/통계
        pg.evaluate("HP.go('records')"); pg.wait_for_timeout(500); snap(pg, "17-records.png")
        pg.evaluate("HP.go('stats')"); pg.wait_for_timeout(500); snap(pg, "18-stats.png")
        pg.evaluate("HP.go('settings')"); pg.wait_for_timeout(500); snap(pg, "19-settings.png")
        print("ERRORS:", errors)
        print("LOGS:", logs[:20])
        b.close()
    httpd.shutdown()

if __name__ == "__main__":
    main()
