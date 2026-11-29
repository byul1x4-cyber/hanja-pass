#!/usr/bin/env python3
"""배포 URL 검증: 모바일 390×844 · 주관식 엔터 흐름 · 쓰기/약자 자가채점 · 2칸 쓰기 · 밑줄."""
import os, sys, json, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = (sys.argv[1] if len(sys.argv) > 1 else "https://byul1x4-cyber.github.io/hanja-pass/").rstrip("/") + "/"
OUT = os.path.join(ROOT, "final-shots", "ux-v3")
os.makedirs(OUT, exist_ok=True)

from playwright.sync_api import sync_playwright

RES = []

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    errs = []
    pg.on("console", lambda m: errs.append(m.type + ": " + m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))

    def goto_q(n):
        pg.evaluate("document.querySelector('#btnList').click()")
        pg.wait_for_timeout(300)
        pg.evaluate(f"document.querySelector('[data-jump=\"{n-1}\"]').click()")
        pg.wait_for_timeout(700)

    pg.goto(BASE + "index.html#/run?id=aw-114-5", wait_until="networkidle")
    pg.wait_for_timeout(1800)

    # 1) 49번 주관식: 버튼 위치 + 엔터 채점 + 엔터 다음
    goto_q(49)
    RES.append(("49 위치", pg.evaluate("""() => {
        const r=el=>el?Math.round(el.getBoundingClientRect().bottom):null;
        const i=document.querySelector('#ansInput'), f=document.querySelector('.qfoot');
        return {inputBottom:r(i), footTop:f?Math.round(f.getBoundingClientRect().top):null,
                gap:f&&i?Math.round(f.getBoundingClientRect().top-i.getBoundingClientRect().bottom):null,
                label:document.querySelector('#btnSubmit')?document.querySelector('#btnSubmit').textContent:null};
    }""")))
    pg.screenshot(path=f"{OUT}/01-q49-buttons.png")
    pg.evaluate("document.querySelector('#ansInput').value='마실 음'")
    pg.evaluate("document.querySelector('#ansInput').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))")
    pg.wait_for_timeout(500)
    RES.append(("49 엔터→채점", pg.evaluate("""() => ({fb:(document.querySelector('.feedback')||{}).textContent||null,
        next:(document.querySelector('#btnNext')||{}).textContent||null})""")))
    pg.screenshot(path=f"{OUT}/02-q49-graded.png")
    pg.evaluate("document.querySelector('#ansInput').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))")
    pg.wait_for_timeout(600)
    RES.append(("49 엔터→다음", pg.evaluate("(document.querySelector('.qhead')||{}).textContent")))
    pg.screenshot(path=f"{OUT}/03-q50.png")

    # 2) 61번 쓰기: 한 화면 + 感 중앙
    goto_q(61)
    RES.append(("61 한화면", pg.evaluate("""() => ({footBottom:Math.round(document.querySelector('.qfoot').getBoundingClientRect().bottom),
        vh:innerHeight, cells:document.querySelectorAll('.pad-host').length})""")))
    pg.screenshot(path=f"{OUT}/04-q61-write.png")
    pg.click("#btnWriteDone")
    pg.wait_for_timeout(1800)
    RES.append(("61 시트", pg.evaluate("""() => {const g=document.querySelector('#ansStages .hd__grid'), s=g?g.querySelector('svg'):null;
        const gr=g.getBoundingClientRect(), sr=s.getBoundingClientRect();
        return {svg:!!s, gridCenter:[Math.round(gr.x+gr.width/2),Math.round(gr.y+gr.height/2)],
                svgCenter:[Math.round(sr.x+sr.width/2),Math.round(sr.y+sr.height/2)],
                self:document.querySelectorAll('[data-self]').length};}""")))
    pg.screenshot(path=f"{OUT}/05-q61-sheet.png")
    pg.evaluate("document.querySelector('[data-self=\"1\"]').click()")
    pg.wait_for_timeout(800)
    RES.append(("61 채점 후", pg.evaluate("""() => ({fb:(document.querySelector('.feedback')||{}).textContent||null,
        next:(document.querySelector('#btnNext')||{}).textContent||null})""")))
    pg.screenshot(path=f"{OUT}/06-q61-graded.png")

    # 3) 64번 약자(者)
    goto_q(64)
    pg.click("#btnWriteDone")
    pg.wait_for_timeout(1700)
    RES.append(("64 시트", pg.evaluate("""() => ({svgs:document.querySelectorAll('#ansStages svg').length,
        label:(document.querySelector('.hd__hun')||{}).textContent,
        replayOff:document.querySelector('#replay').disabled})""")))
    pg.screenshot(path=f"{OUT}/07-q64-sheet.png")
    pg.evaluate("document.querySelector('.sheet .x').click()")
    pg.wait_for_timeout(400)

    # 4) 65번 약자(戰 → 战/戦)
    goto_q(65)
    pg.click("#btnWriteDone")
    pg.wait_for_timeout(1700)
    RES.append(("65 시트", pg.evaluate("""() => ({chips:[...document.querySelectorAll('.chip-btn')].map(b=>b.textContent),
        svgs:document.querySelectorAll('#ansStages svg').length,
        replayOff:document.querySelector('#replay').disabled})""")))
    pg.screenshot(path=f"{OUT}/08-q65-sheet.png")
    pg.evaluate("document.querySelector('#replay').click()")
    pg.wait_for_timeout(1200)
    pg.screenshot(path=f"{OUT}/09-q65-replay.png")
    pg.evaluate("document.querySelectorAll('.chip-btn')[1].click()")
    pg.wait_for_timeout(1400)
    RES.append(("65 戦 폴백", pg.evaluate("""() => ({svgs:document.querySelectorAll('#ansStages svg').length,
        text:document.querySelector('#ansStages').innerText,
        replayOff:document.querySelector('#replay').disabled,
        hint:(document.querySelector('#ansHint')||{}).textContent})""")))
    pg.screenshot(path=f"{OUT}/10-q65-fallback.png")
    pg.evaluate("document.querySelector('.sheet .x').click()")
    pg.wait_for_timeout(400)

    # 5) 83번 두 글자 쓰기 + 84번 밑줄
    goto_q(83)
    RES.append(("83 두칸", pg.evaluate("""() => ({cells:document.querySelectorAll('.pad-host').length,
        footBottom:Math.round(document.querySelector('.qfoot').getBoundingClientRect().bottom), vh:innerHeight})""")))
    pg.screenshot(path=f"{OUT}/11-q83-two-cells.png")
    pg.click("#btnWriteDone")
    pg.wait_for_timeout(1800)
    RES.append(("83 시트", pg.evaluate("""() => ({stages:document.querySelectorAll('#ansStages [data-stage]').length,
        svgs:document.querySelectorAll('#ansStages svg').length})""")))
    pg.screenshot(path=f"{OUT}/12-q83-sheet.png")
    pg.evaluate("document.querySelector('.sheet .x').click()")
    pg.wait_for_timeout(400)
    goto_q(84)
    RES.append(("84 밑줄", pg.evaluate("""() => ({u:document.querySelectorAll('.qtext u').length,
        text:(document.querySelector('.qtext u')||{}).textContent})""")))
    pg.screenshot(path=f"{OUT}/13-q84-underline.png")

    RES.append(("콘솔 에러", errs))
    ctx.close()
    b.close()

for k, v in RES:
    print(k, ":", json.dumps(v, ensure_ascii=False) if not isinstance(v, str) else v)
print("SHOTS:", OUT)
