#!/usr/bin/env python3
"""대한검정회 공개 기출(정답·해설 포함 PDF) 파서 → 앱 JSON."""
import re, json, sys, os
import pymupdf

CIRCLED = "①②③④⑤⑥⑦⑧⑨⑩"

def text_of(path):
    doc = pymupdf.open(path)
    return "\n".join(p.get_text() for p in doc)

def parse(path, grade, rnd, total, pas, minutes, date=""):
    raw = text_of(path)
    # 항목 번호 앞에서 자르기
    parts = re.split(r"(?m)^\s*(\d{1,3})\.\s*", raw)
    items = {}
    # parts: [pre, n1, body1, n2, body2, ...]
    for k in range(1, len(parts) - 1, 2):
        n = int(parts[k]); body = parts[k + 1]
        if n in items:
            continue
        items[n] = body
    out = []
    for n in range(1, total + 1):
        body = items.get(n)
        if body is None:
            continue
        # 정답: 첫 '(' 다음의 동그라미 숫자
        m = re.search(r"\([\s\n]*([" + CIRCLED + r"])[\s\n]*\)", body)
        pick = m.group(1) if m else None
        body2 = (body[:m.start()] + body[m.end():]) if m else body
        # 보기: 동그라미 기호로 분해
        opts = {}
        for i, ch in enumerate(CIRCLED):
            idx = body2.find(ch)
            if idx < 0:
                continue
            end = len(body2)
            for ch2 in CIRCLED[i + 1:]:
                j = body2.find(ch2, idx + 1)
                if j > 0: end = min(end, j)
            seg = body2[idx + 1:end]
            seg = seg.split("[설명]")[0].split("♣")[0]
            seg = re.sub(r"\s+", " ", seg).strip(" )")
            if seg:
                opts[ch] = seg
        # 발문: 첫 '(' 앞까지, 번호·줄바꿈 정리
        stem = body[:m.start()] if m else body.split("[설명]")[0]
        stem = re.sub(r"\s+", " ", stem).strip()
        stem = re.sub(r"^[)\s]+", "", stem)
        # 해설
        note = ""
        if "[설명]" in body:
            note = body.split("[설명]", 1)[1]
            note = re.sub(r"\s+", " ", note).strip()[:160]
        if not pick or not opts:
            continue
        # 발문 보정: 문제지에 실린 지시문이 정답 PDF에는 없어 선택지 모양으로 되살린다
        all_hanja = all(re.fullmatch(r"[\u4e00-\u9fff]+", re.sub(r"\s", "", v)) for v in opts.values())
        all_hangul = all(re.search(r"[가-힣]", v) for v in opts.values())
        if re.fullmatch(r"[\u4e00-\u9fff]", stem.strip()) and all_hangul:
            stem = "다음 한자의 훈음으로 알맞은 것은? <b>" + stem.strip() + "</b>"
        elif re.fullmatch(r"[가-힣]{1,3} [가-힣]{1,3}", stem.strip()) and all_hanja:
            stem = "다음 뜻과 음에 알맞은 한자를 고르세요. <b>" + stem.strip() + "</b>"
        q = {"n": n, "t": "mc", "q": stem, "a": opts.get(pick, ""), "pick": pick, "opts": opts}
        if note:
            q["note"] = note
        out.append(q)
    types = {"mc": len(out)}
    return {
        "id": f"gj-{rnd}-{grade}", "org": "gj", "orgName": "대한검정회",
        "grade": grade, "round": rnd, "date": date,
        "total": total, "pass": pas, "minutes": minutes,
        "source": f"대한검정회 공개 기출문제 제{rnd}회 {grade}" + (f"({date})" if date else ""),
        "sections": [], "questions": out,
        "stats": {"kept": len(out), "missing": [[n, "none"] for n in range(1, total + 1) if n not in items][:10], "types": types, "skipped": 0},
    }

if __name__ == "__main__":
    path, grade, rnd = sys.argv[1], sys.argv[2], int(sys.argv[3])
    total = int(sys.argv[4]) if len(sys.argv) > 4 else 50
    pas = int(sys.argv[5]) if len(sys.argv) > 5 else 35
    d = parse(path, grade, rnd, total, pas, 40)
    os.makedirs("data/exams", exist_ok=True)
    json.dump(d, open(f"data/exams/{d['id']}.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(d["id"], "kept", d["stats"]["kept"], "missing", d["stats"]["missing"][:5])
    for q in d["questions"][:3] + d["questions"][-3:]:
        print(q)
