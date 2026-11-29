#!/usr/bin/env python3
"""실서비스 검증(배포 URL): 모바일 390×844 · 태블릿 834×1112 전 항목 + 콘솔 에러.
사용: python3 tools/verify_live2.py https://byul1x4-cyber.github.io/hanja-pass/
"""
import sys, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = (sys.argv[1] if len(sys.argv) > 1 else "https://byul1x4-cyber.github.io/hanja-pass/").rstrip("/") + "/"
OUT = os.path.join(ROOT, "final-shots", "live-v2")
os.makedirs(OUT, exist_ok=True)

from playwright.sync_api import sync_playwright


def run(pg, tag, res):
    errs = []
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
    pg.goto(BASE + "index.html", wait_until="networkidle")
    pg.wait_for_timeout(1200)
    pg.screenshot(path=f"{OUT}/{tag}-01-home.png")
    res.append(("탭", pg.eval_on_selector_all("#tabbar a span", "els=>els.map(e=>e.textContent)")))

    # 급수 선택: 2개 탭
    pg.click("#btnGrade"); pg.wait_for_timeout(500)
    res.append(("급수 탭", pg.eval_on_selector_all(".orggrid button", "els=>els.map(e=>e.textContent)")))
    pg.screenshot(path=f"{OUT}/{tag}-02-grade.png")
    pg.evaluate("document.querySelector('.sheet .x').click()"); pg.wait_for_timeout(600)

    # 검색 3탭 + 필기 인식
    pg.evaluate("HP.go('search')"); pg.wait_for_timeout(500)
    res.append(("검색 탭", pg.eval_on_selector_all(".segbar button span", "els=>els.map(e=>e.textContent)")))
    pg.click('.segbar button[data-t="hand"]'); pg.wait_for_timeout(400)
    box = pg.eval_on_selector("#handInk canvas", "e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}}")
    pg.mouse.move(box["x"] + box["w"] * 0.22, box["y"] + box["h"] * 0.5)
    pg.mouse.down()
    for k in range(1, 9):
        pg.mouse.move(box["x"] + box["w"] * (0.22 + 0.07 * k), box["y"] + box["h"] * 0.5, steps=2)
    pg.mouse.up()
    pg.wait_for_timeout(3500)
    res.append(("필기 후보", pg.eval_on_selector_all("#hRes .hcell b", "els=>els.slice(0,5).map(e=>e.textContent)")))
    pg.screenshot(path=f"{OUT}/{tag}-03-search-hand.png")
    pg.click('.segbar button[data-t="cam"]'); pg.wait_for_timeout(400)
    pg.screenshot(path=f"{OUT}/{tag}-04-search-cam.png")

    # 서당: 새 과정 → 홈
    pg.click('#tabbar a[data-tab="seodang"]'); pg.wait_for_timeout(500)
    if pg.query_selector("#sdNew"):
        pg.click("#sdNew"); pg.wait_for_timeout(600)
        pg.click('.opt[data-g="split"][data-v="perday"]'); pg.wait_for_timeout(200)
        pg.fill("#csPerDay", "10"); pg.dispatch_event("#csPerDay", "input"); pg.wait_for_timeout(300)
        pg.screenshot(path=f"{OUT}/{tag}-05-course-new.png", full_page=False)
        pg.click("#csStart"); pg.wait_for_timeout(800)
    res.append(("서당", pg.inner_text("#view").replace("\n", " | ")[:90]))
    pg.screenshot(path=f"{OUT}/{tag}-06-seodang.png")

    # 수업 허브 → 훑어보기
    pg.click("#sdStart"); pg.wait_for_timeout(700)
    res.append(("수업 허브 단계", pg.eval_on_selector_all(".ls-step", "els=>els.map(e=>e.className.replace('ls-step ',''))")))
    pg.screenshot(path=f"{OUT}/{tag}-07-lesson-hub.png")
    pg.click('.ls-step[data-p="browse"]'); pg.wait_for_timeout(700)
    pg.screenshot(path=f"{OUT}/{tag}-08-browse.png")
    pg.click("#lsNext"); pg.wait_for_timeout(1000)
    res.append(("플래시", pg.inner_text("#fPos")))
    pg.screenshot(path=f"{OUT}/{tag}-09-flash.png")

    # 플래시카드 카드 뒤집기 + 3버튼
    pg.click("#fCard"); pg.wait_for_timeout(700)
    pg.screenshot(path=f"{OUT}/{tag}-10-flash-back.png")
    for _ in range(11):
        if not pg.query_selector('[data-s="known"]'):
            break
        pg.click('[data-s="known"]'); pg.wait_for_timeout(160)
    pg.wait_for_timeout(400)
    pg.click("#fDone"); pg.wait_for_timeout(800)
    res.append(("확인퀴즈", pg.inner_text(".qhead") if pg.query_selector(".qhead") else "NONE"))
    pg.screenshot(path=f"{OUT}/{tag}-11-quiz.png")
    qn = 0
    while pg.query_selector("#lqOpts") and qn < 14:
        pg.evaluate("() => { const o=document.querySelector('#lqOpts .qopt'); if(o) o.click(); }")
        pg.wait_for_timeout(150)
        nx = pg.query_selector("#lqNext")
        if nx:
            nx.click(); pg.wait_for_timeout(180)
        qn += 1
    pg.wait_for_timeout(500)
    pg.screenshot(path=f"{OUT}/{tag}-12-quiz-result.png")
    res.append(("과정 진행", pg.evaluate("JSON.stringify({done:HP.state.course.done.length, streak:HP.state.course.streak})")))
    pg.click("#lqDone"); pg.wait_for_timeout(700)
    pg.screenshot(path=f"{OUT}/{tag}-13-seodang-done.png")

    # 쓰기 연습 한 화면 + 가이드
    pg.evaluate("HP.go('write')"); pg.wait_for_timeout(600)
    pg.click('[data-x="start"]'); pg.wait_for_timeout(2600)
    m = pg.evaluate("""() => {
      const st=document.querySelector('#wpStage').getBoundingClientRect();
      const acts=document.querySelector('#wActs').getBoundingClientRect();
      return {stage:Math.round(st.width), actsBottom:Math.round(acts.bottom), vh:window.innerHeight,
              scroll: document.scrollingElement.scrollHeight > window.innerHeight + 1,
              nums: document.querySelectorAll('.gw-num circle').length,
              strokes: document.querySelectorAll('.gw-outline path').length};
    }""")
    res.append(("쓰기 화면", m))
    pg.screenshot(path=f"{OUT}/{tag}-14-write.png")
    pg.click("#wPlay"); pg.wait_for_timeout(1800)
    pg.screenshot(path=f"{OUT}/{tag}-15-write-play.png")
    pg.click("#wMode"); pg.wait_for_timeout(400)
    pg.screenshot(path=f"{OUT}/{tag}-16-write-plain.png")

    # 스와이프 잠금(쓰기 화면에서 밀어도 유지)
    before = pg.evaluate("location.hash")
    pg.evaluate("""() => {
      const mk=(t,x,y)=>document.dispatchEvent(new TouchEvent(t,{bubbles:true,cancelable:true,
        touches:t==='touchend'?[]:[new Touch({identifier:1,target:document.body,clientX:x,clientY:y})]}));
      mk('touchstart',10,300); mk('touchmove',100,304); mk('touchmove',200,305); mk('touchend',200,305);
    }""")
    pg.wait_for_timeout(600)
    res.append(("쓰기 스와이프 잠금", before + " -> " + pg.evaluate("location.hash")))
    pg.click("#wQuit"); pg.wait_for_timeout(600)

    # 설정
    pg.click('#tabbar a[data-tab="settings"]'); pg.wait_for_timeout(600)
    pg.screenshot(path=f"{OUT}/{tag}-17-settings.png")
    res.append(("설정 항목", pg.eval_on_selector_all(".stg-row__b b", "els=>els.map(e=>e.textContent)")))
    pg.click('[data-act="font"]'); pg.wait_for_timeout(350)
    pg.screenshot(path=f"{OUT}/{tag}-18-settings-font.png")
    pg.click('.fontrow .fontrow__t'); pg.wait_for_timeout(500)

    res.append(("콘솔 에러", errs))
    return errs


def main():
    allres = {}
    with sync_playwright() as p:
        b = p.chromium.launch()
        for tag, vp, mob in (("mobile", {"width": 390, "height": 844}, True),
                             ("tablet", {"width": 834, "height": 1112}, False)):
            ctx = b.new_context(viewport=vp, device_scale_factor=2, is_mobile=mob, has_touch=mob, accept_downloads=True)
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
    total = sum(len(v) for res in allres.values() for k, v in res if k == "콘솔 에러")
    print("TOTAL CONSOLE ERRORS:", total)
    print("SHOTS:", OUT)


if __name__ == "__main__":
    main()
