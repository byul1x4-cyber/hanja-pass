#!/usr/bin/env python3
"""배포 URL 실서비스 검증: 모바일·태블릿 뷰포트에서 핵심 5개 항목 + 콘솔 에러.

사용: python3 tools/verify_live.py https://byul1x4-cyber.github.io/hanja-pass/
     LD_LIBRARY_PATH=/workspace/.syslibs/root/usr/lib/x86_64-linux-gnu 필요
"""
import sys, os, json

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8765/").rstrip("/") + "/"
OUT = os.path.join(ROOT, "final-shots", "live")
os.makedirs(OUT, exist_ok=True)

def run(pg, tag, results):
    errs = []
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
    pg.goto(BASE + "index.html", wait_until="networkidle")
    pg.wait_for_timeout(1200)
    pg.screenshot(path=f"{OUT}/{tag}-01-home.png")
    card = pg.inner_text(".gradecard").replace("\n", " ")
    results.append(("급수 카드", card))

    # 어문회 5급 선택 → 읽기 500 / 쓰기 300
    pg.evaluate("HP.state.org='aw';HP.state.gid='5';HP.save();HP.render()")
    pg.wait_for_timeout(600)
    sc = pg.evaluate("[HP.scope().chars.length, HP.writeScope().length]")
    results.append(("5급 읽기/쓰기", sc))
    pg.evaluate("HP.go('list?f=write')")
    pg.wait_for_timeout(600)
    results.append(("쓰기 목록", pg.inner_text("#listCount")))
    pg.screenshot(path=f"{OUT}/{tag}-02-list-write.png")

    # 검정회 전환
    pg.evaluate("HP.state.org='gj';HP.state.gid='5';HP.save();HP.render()")
    pg.wait_for_timeout(600)
    sc2 = pg.evaluate("[HP.scope().chars.length, HP.writeScope().length]")
    results.append(("검정회 5급", sc2))
    pg.screenshot(path=f"{OUT}/{tag}-03-gj.png")

    # 획순 쓰기
    pg.evaluate("HP.state.org='aw';HP.state.gid='5';HP.save();HP.render();HP.go('write?c=%E5%AD%B8')")
    pg.wait_for_timeout(2200)
    has_svg = bool(pg.query_selector("#wAnim svg"))
    results.append(("획순 렌더", has_svg))
    pg.screenshot(path=f"{OUT}/{tag}-04-write.png")

    # 실제 기출
    pg.evaluate("HP.go('run?id=aw-114-5')")
    pg.wait_for_timeout(2200)
    prog = pg.inner_text(".qhead") if pg.query_selector(".qhead") else "NONE"
    results.append(("기출 문항", prog))
    if pg.query_selector("#ansInput"):
        pg.fill("#ansInput", "기대")
        pg.evaluate("document.querySelector('#btnSubmit').click()")
        pg.wait_for_timeout(500)
        fb = pg.inner_text(".feedback") if pg.query_selector(".feedback") else ""
        results.append(("기출 채점", fb.replace("\n", " ")[:40]))
        pg.screenshot(path=f"{OUT}/{tag}-05-exam.png")

    # 모의고사
    pg.evaluate("HP.go('run?mock=1')")
    pg.wait_for_timeout(1600)
    q = pg.inner_text(".qtext") if pg.query_selector(".qtext") else "NONE"
    results.append(("모의고사", q.replace("\n", " ")[:60]))
    pg.screenshot(path=f"{OUT}/{tag}-06-mock.png")

    results.append(("콘솔 에러", errs))
    return errs

def main():
    from playwright.sync_api import sync_playwright
    allres = {}
    with sync_playwright() as p:
        b = p.chromium.launch()
        for tag, vp, mobile in (("mobile", {"width": 390, "height": 844}, True),
                                ("tablet", {"width": 834, "height": 1112}, False)):
            ctx = b.new_context(viewport=vp, device_scale_factor=2, is_mobile=mobile, has_touch=mobile)
            pg = ctx.new_page()
            res = []
            run(pg, tag, res)
            allres[tag] = res
            ctx.close()
        b.close()
    for tag, res in allres.items():
        print("==", tag)
        for k, v in res:
            print("  ", k, ":", v)
    errs = sum((len(v) for k, v in allres["mobile"] + allres["tablet"] if k == "콘솔 에러"), 0)
    print("TOTAL CONSOLE ERRORS:", errs)
    print("SHOTS:", OUT)

if __name__ == "__main__":
    main()
