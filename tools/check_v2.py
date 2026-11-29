#!/usr/bin/env python3
"""로컬 검증: 1차 피드백 반영 항목(급수 2탭·제스처·검색 3탭·플래시카드·쓰기 한 화면·설정)."""
import http.server, socketserver, threading, functools, os, sys, json

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8781
OUT = os.path.join(ROOT, "preview", "v2")
os.makedirs(OUT, exist_ok=True)


def main():
    from playwright.sync_api import sync_playwright
    h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", PORT), h)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{PORT}/index.html"
    errs = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                            is_mobile=True, has_touch=True)
        pg = ctx.new_page()
        pg.on("console", lambda m: errs.append("console:" + m.text) if m.type == "error" else None)
        pg.on("pageerror", lambda e: errs.append("pageerror:" + str(e)))
        pg.goto(base, wait_until="networkidle")
        pg.wait_for_timeout(900)
        pg.screenshot(path=f"{OUT}/01-home.png")
        print("home:", pg.inner_text("#topTitle"), "| tabbar:", pg.query_selector("#tabbar") is not None)

        # 급수 선택: 2개 탭만
        pg.click("#btnGrade")
        pg.wait_for_timeout(500)
        orgs = pg.eval_on_selector_all(".orggrid button", "els => els.map(e => e.textContent)")
        print("orggrid:", orgs)
        pg.screenshot(path=f"{OUT}/02-grade.png")
        # 시트 아래로 당겨 닫기(터치 흉내: pointer는 터치 미지원 → touch 이벤트 디스패치)
        pg.evaluate("""() => {
          const s = document.querySelector('.sheet');
          const mk = (t, y) => { const ev = new TouchEvent(t, {bubbles:true, cancelable:true,
             touches: t==='touchend'?[]:[new Touch({identifier:1,target:s,clientX:180,clientY:y})]}); s.dispatchEvent(ev); };
          mk('touchstart', 200); mk('touchmove', 260); mk('touchmove', 330); mk('touchend', 330);
        }""")
        pg.wait_for_timeout(500)
        print("sheet closed by drag:", pg.query_selector(".sheet") is None)

        # 검색 3탭
        pg.evaluate("HP.go('search')")
        pg.wait_for_timeout(500)
        print("search tabs:", pg.eval_on_selector_all(".segbar button span", "els=>els.map(e=>e.textContent)"))
        pg.screenshot(path=f"{OUT}/03-search-type.png")
        pg.click('.segbar button[data-t="hand"]')
        pg.wait_for_timeout(400)
        pg.screenshot(path=f"{OUT}/04-search-hand.png")
        # 캔버스에 一 비슷한 가로획
        box = pg.eval_on_selector("#handInk canvas", "e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}}")
        pg.mouse.move(box["x"] + box["w"] * 0.2, box["y"] + box["h"] * 0.5)
        pg.mouse.down()
        for k in range(1, 10):
            pg.mouse.move(box["x"] + box["w"] * (0.2 + 0.06 * k), box["y"] + box["h"] * 0.5, steps=2)
        pg.mouse.up()
        pg.wait_for_timeout(3500)
        res = pg.eval_on_selector_all("#hRes .hcell b", "els=>els.slice(0,6).map(e=>e.textContent)")
        print("hand match:", res, "|", pg.inner_text("#hHint"))
        pg.screenshot(path=f"{OUT}/05-search-hand-result.png")
        pg.click('.segbar button[data-t="cam"]')
        pg.wait_for_timeout(300)
        print("cam:", pg.inner_text("#camMsg"))
        pg.screenshot(path=f"{OUT}/06-search-cam.png")

        # 플래시카드 선택 팝업
        pg.evaluate("HP.go('flash')")
        pg.wait_for_timeout(600)
        print("picker:", (pg.inner_text(".dlg") or "").replace("\n", " | ")[:180])
        pg.screenshot(path=f"{OUT}/07-flash-picker.png")
        # 아는 글자 토글
        pg.click('.strow[data-st="known"]')
        pg.wait_for_timeout(200)
        print("total after known:", pg.inner_text(".dlg__total"))
        pg.click('[data-x="start"]')
        pg.wait_for_timeout(700)
        pg.screenshot(path=f"{OUT}/08-flash-front.png")
        pg.click("#fCard")
        pg.wait_for_timeout(600)
        pg.screenshot(path=f"{OUT}/09-flash-back.png")
        print("flash pos:", pg.inner_text("#fPos"), "| bare:", pg.evaluate("document.body.classList.contains('is-bare')"))

        # 쓰기 연습: 한 화면 맞춤
        pg.evaluate("HP.go('write')")
        pg.wait_for_timeout(600)
        pg.click('[data-x="start"]')
        pg.wait_for_timeout(2500)
        pg.screenshot(path=f"{OUT}/10-write.png")
        box2 = pg.eval_on_selector("#wpStage", "e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}}")
        metrics = pg.evaluate("""() => {
          const st = document.querySelector('#wpStage').getBoundingClientRect();
          const acts = document.querySelector('#wActs').getBoundingClientRect();
          return {stage:{w:st.width,h:st.height,bottom:st.bottom}, acts:{bottom:acts.bottom},
                  vh: window.innerHeight, docH: document.documentElement.scrollHeight,
                  scrollable: document.scrollingElement.scrollHeight > window.innerHeight + 1,
                  guide: !!document.querySelector('#wpGuide svg'), nums: document.querySelectorAll('.gw-num circle').length};
        }""")
        print("write metrics:", metrics)
        pg.click("#wMode")
        pg.wait_for_timeout(300)
        print("mode btn:", pg.inner_text("#wMode"))
        pg.screenshot(path=f"{OUT}/11-write-plain.png")
        pg.click("#wMode")
        pg.wait_for_timeout(300)
        print("mode btn:", pg.inner_text("#wMode"))
        pg.screenshot(path=f"{OUT}/12-write-none.png")
        pg.click("#wMode")

        # 설정
        pg.evaluate("HP.go('settings')")
        pg.wait_for_timeout(600)
        pg.screenshot(path=f"{OUT}/13-settings.png", full_page=True)
        print("settings rows:", pg.eval_on_selector_all(".stg-row__b b", "els=>els.map(e=>e.textContent)"))
        pg.click('[data-act="font"]')
        pg.wait_for_timeout(400)
        pg.screenshot(path=f"{OUT}/14-settings-font.png")
        pg.click('.fontrow[data-f="sans"]')
        pg.wait_for_timeout(500)
        print("font class:", pg.evaluate("document.documentElement.className"))
        pg.evaluate("HP.openFontDialog()")
        pg.wait_for_timeout(300)
        pg.click('.fontrow[data-f="serif"]')
        pg.wait_for_timeout(400)
        pg.click('[data-act="quiz"]')
        pg.wait_for_timeout(300)
        pg.screenshot(path=f"{OUT}/15-settings-quiz.png")
        pg.click('[data-n="30"]')
        pg.wait_for_timeout(400)
        print("quiz setting:", pg.evaluate("HP.settings().quizCount"))
        pg.click('[data-act="ftime"]')
        pg.wait_for_timeout(300)
        pg.screenshot(path=f"{OUT}/16-settings-time.png")
        pg.eval_on_selector("#rFront", "e=>{e.value=5;e.dispatchEvent(new Event('input'))}")
        pg.eval_on_selector("#rBack", "e=>{e.value=4;e.dispatchEvent(new Event('input'))}")
        pg.wait_for_timeout(200)
        print("slider labels:", pg.inner_text("#vFront"), pg.inner_text("#vBack"))
        pg.click('[data-x="ok"]')
        pg.wait_for_timeout(400)
        print("flash time:", pg.evaluate("[HP.settings().flashFront, HP.settings().flashBack]"))
        pg.click('[data-act="backup"]')
        pg.wait_for_timeout(400)
        pg.screenshot(path=f"{OUT}/17-settings-backup.png")
        with pg.expect_download() as dl:
            pg.click('[data-bk="save"]')
        d = dl.value
        print("backup file:", d.suggested_filename)
        d.save_as(os.path.join(OUT, "backup.json"))
        pg.keyboard.press("Escape")
        pg.evaluate("document.querySelector('.dlg-backdrop') && document.querySelector('.dlg-backdrop').remove()")
        pg.wait_for_timeout(200)
        pg.click('[data-act="reset"]')
        pg.wait_for_timeout(300)
        pg.screenshot(path=f"{OUT}/18-settings-reset1.png")
        pg.click('[data-x="next"]')
        pg.wait_for_timeout(300)
        pg.screenshot(path=f"{OUT}/19-settings-reset2.png")
        pg.click('[data-x="cancel"]')

        # 스와이프 뒤로: 일반 화면 OK / 학습 세션 잠금
        pg.evaluate("HP.go('list')")
        pg.wait_for_timeout(500)
        before = pg.evaluate("location.hash")
        pg.evaluate("""() => {
          const mk = (t,x,y) => document.dispatchEvent(new TouchEvent(t,{bubbles:true,cancelable:true,
            touches: t==='touchend'?[]:[new Touch({identifier:1,target:document.body,clientX:x,clientY:y})]}));
          mk('touchstart', 10, 300); mk('touchmove', 90, 305); mk('touchmove', 180, 306); mk('touchend', 180, 306);
        }""")
        pg.wait_for_timeout(700)
        print("swipe back list:", before, "->", pg.evaluate("location.hash"))
        pg.evaluate("HP.go('flash')")
        pg.wait_for_timeout(400)
        pg.click('[data-x="start"]')
        pg.wait_for_timeout(500)
        before2 = pg.evaluate("location.hash")
        pg.evaluate("""() => {
          const mk = (t,x,y) => document.dispatchEvent(new TouchEvent(t,{bubbles:true,cancelable:true,
            touches: t==='touchend'?[]:[new Touch({identifier:1,target:document.body,clientX:x,clientY:y})]}));
          mk('touchstart', 10, 300); mk('touchmove', 90, 305); mk('touchmove', 200, 306); mk('touchend', 200, 306);
        }""")
        pg.wait_for_timeout(700)
        print("swipe back flash (must stay):", before2, "->", pg.evaluate("location.hash"))

        print("CONSOLE ERRORS:", len(errs))
        for e in errs[:10]:
            print("  ", e)
        b.close()
    httpd.shutdown()


if __name__ == "__main__":
    main()
