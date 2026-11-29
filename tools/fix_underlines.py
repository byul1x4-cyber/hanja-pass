#!/usr/bin/env python3
"""기출 '밑줄 친 …' 문항의 밑줄(<u class="hl">) 복원.

- 지시문(section desc)에 '밑줄'이 있는데 본문에 <u>가 없는 문항만 대상
- 본문에 한자가 있으면(독음·반의어형) 그 한자어에, 한글이면(한자 쓰기형)
  정답 한자어의 한글 표기(단어 사전 → 글자별 음가 + 두음법칙 변형)에 밑줄을 넣는다.
"""
import json, glob, re, os, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

CHAR = {}
for fn in ("data/aw.json", "data/gj.json"):
    for a in json.load(open(fn, encoding="utf-8"))["chars"]:
        CHAR[a[0]] = {"h": a[2], "e": a[3]}

WORDS = {}
for w in json.load(open("data/words.json", encoding="utf-8")):
    WORDS.setdefault(w[1], []).append(w[0])

DUEUM = {"녀": "여", "뇨": "요", "뉴": "유", "니": "이", "냐": "야", "녁": "역",
         "라": "나", "로": "노", "루": "누", "리": "이", "래": "내", "량": "양", "려": "여",
         "력": "역", "련": "연", "렬": "열", "령": "영", "례": "예", "료": "요", "룡": "용",
         "류": "유", "륙": "육", "률": "율", "륭": "융", "름": "음", "릉": "응"}

CJK = re.compile(r"[\u3400-\u9fff\uf900-\ufaff]+")

# 여러 음으로 읽히는 글자(다음자)·두음 보정
READING_EXTRA = {"不": ["부", "불"], "車": ["차", "거"], "金": ["금", "김"], "樂": ["악", "락"],
                 "女": ["여", "녀"], "六": ["육", "유"], "易": ["역", "이"], "說": ["설", "세"],
                 "石": ["석", "시"], "北": ["북", "배"], "宅": ["택", "댁"], "寸": ["촌"], "十": ["십"]}


def hchars(s):
    return "".join(CJK.findall(unicodedata.normalize("NFKC", s or "")))


def readings(word):
    out = [""]
    for ch in word:
        e = (CHAR.get(ch) or {}).get("e") or ""
        opts = [e] + [x for x in READING_EXTRA.get(ch, []) if x != e]
        out = [o + x for o in out for x in opts][:24]
    return out


def candidates(word):
    cands = []
    for w in WORDS.get(word, []):
        if w not in cands:
            cands.append(w)
    for r in readings(word):
        if r and r not in cands:
            cands.append(r)
        if r and r[0] in DUEUM:
            v = DUEUM[r[0]] + r[1:]
            if v not in cands:
                cands.append(v)
    return cands


def main():
    total = fixed = 0
    misses = []
    for f in sorted(glob.glob("data/exams/*.json")):
        if f.endswith("index.json"):
            continue
        d = json.load(open(f, encoding="utf-8"))
        secs = d.get("sections") or []
        changed = False
        for q in d.get("questions", []):
            sec = next((s for s in secs if s.get("from", 0) <= q.get("n", 0) <= s.get("to", 0)), None)
            desc = (sec or {}).get("desc") or ""
            body = q.get("q") or ""
            if "밑줄" not in desc:
                continue
            total += 1
            if "<u" in body:
                continue
            runs = CJK.findall(body)
            if runs:
                target = max(runs, key=len)
                q["q"] = body.replace(target, '<u class="hl">' + target + "</u>", 1)
                q["underline"] = target
                fixed += 1
                changed = True
                continue
            word = hchars(q.get("a"))
            hit = None
            for cand in candidates(word):
                if cand and cand in body:
                    hit = cand
                    break
            if not hit and len(word) == 1:
                # 8급 의미 문제: 밑줄 친 말 = 그 글자의 훈
                hun = (CHAR.get(word) or {}).get("h") or ""
                hun = hun.split("/")[-1].strip()
                if hun and hun in body:
                    hit = hun
            if hit:
                q["q"] = body.replace(hit, '<u class="hl">' + hit + "</u>", 1)
                q["underline"] = hit
                fixed += 1
                changed = True
            else:
                misses.append((os.path.basename(f), q.get("n"), q.get("t"), q.get("a"), body[:44]))
        if changed:
            json.dump(d, open(f, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("밑줄 지시문 문항:", total, "| 새로 복원:", fixed, "| 남은 미복원:", len(misses))
    for m in misses:
        print("  !", m)


if __name__ == "__main__":
    main()
