#!/usr/bin/env python3
"""한국어문회 공개 기출문제 PDF → 정적 JSON 파서 (v5, 최종)."""
import re, json, os, glob, sys
import pymupdf

CIRCLED = "①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳"
FURNITURE = re.compile(r"^(\(사\)한국어문회|제\d+회 전국한자능력검정시험|<계속>|<끝>|-\s*\d+\s*-\s*$|♣)")


def page_texts(path):
    doc = pymupdf.open(path)
    return [p.get_text() for p in doc]


def split_pages(pages):
    q, a = [], []
    for t in pages:
        (a if ("답안란" in t and "답안지(" in t) else q).append(t)
    return q, a


def clean(line):
    return line.replace("\u00a0", " ").strip()


def parse_questions(qpages):
    sections, items = [], []
    cur = None
    seen_item = False
    for pi, page in enumerate(qpages):
        for raw in page.split("\n"):
            line = clean(raw)
            if not line:
                continue
            m = re.match(r"^\[\s*(?:문제|問)\s*(\d+)\s*[-–~]\s*(\d+)\s*\]\s*(.*)$", line)
            if m:
                cur = {"range": [int(m.group(1)), int(m.group(2))], "desc": m.group(3), "page": pi}
                sections.append(cur)
                seen_item = False
                continue
            toks = list(re.finditer(r"\[\s*(\d{1,3})\s*\]", line))
            if toks:
                for k, t in enumerate(toks):
                    end = toks[k + 1].start() if k + 1 < len(toks) else len(line)
                    body = line[t.end():end].strip()
                    items.append({"n": int(t.group(1)), "lines": [body] if body else [], "page": pi})
                seen_item = True
                continue
            if cur is not None and not seen_item:
                cur["desc"] += " " + line
            elif items:
                items[-1]["lines"].append(line)
    for s in sections:
        s["desc"] = re.sub(r"\s+", " ", s["desc"]).strip()
    for it in items:
        it["lines"] = [l for l in it["lines"] if not FURNITURE.match(l)]
    return sections, items


def parse_option_map(desc):
    opts = {}
    for i, ch in enumerate(CIRCLED):
        idx = desc.find(ch)
        if idx < 0:
            continue
        end = len(desc)
        for ch2 in CIRCLED[i + 1:]:
            j = desc.find(ch2, idx + 1)
            if j > 0:
                end = min(end, j)
        seg = desc[idx + 1:end].strip(" ,·")
        seg = re.sub(r"\s+", " ", seg).strip()
        if seg:
            opts[ch] = seg
    return opts


def parse_answers(apages):
    ans = {}
    for page in apages:
        toks = [t for t in (clean(l) for l in page.split("\n")) if t]
        for i, t in enumerate(toks[:-1]):
            if re.fullmatch(r"\d{1,3}", t):
                n = int(t)
                if 1 <= n <= 200 and n not in ans:
                    nxt = toks[i + 1]
                    if re.fullmatch(r"\d{1,3}", nxt):
                        continue
                    if nxt in ("정답", "번호", "답안란", "채점란", "감독위원", "채점위원"):
                        continue
                    ans[n] = nxt
    return ans


def norm_answer(a):
    a = a.strip()
    if a and a[0] in CIRCLED:
        return a[0], a[1:].strip()
    return None, a


def classify(desc):
    d = desc.replace(" ", "")
    find = "<보기>에서" in d
    if "진하게" in d or "짙게" in d: return "stroke-order"
    if "약자" in d: return "yakja"
    if "반대" in d or "상대" in d: return "antonym"
    if "같거나비슷" in d or "비슷한" in d: return "synonym"
    if "同音語" in d or "동음" in d: return "homophone"
    if "성어" in d: return "idiom"
    if "訓과音을가진" in d: return "hunum2hanja"
    if find and "漢字語" in d and ("골라" in d or "찾아" in d): return "word-mc"
    if find and "訓" in d and ("골라" in d or "찾아" in d or "알맞은" in d): return "hunum-mc"
    if find and "音" in d and "訓" not in d and ("골라" in d or "찾아" in d): return "eum-mc"
    if "뜻에맞는漢字語" in d: return "definition"
    if "訓(훈:뜻)과音" in d and "쓰" in d: return "hunum"
    if "訓과音" in d and "쓰" in d: return "hunum"
    if "漢字로쓰" in d: return "write-word"
    if "讀音" in d or "독음" in d: return "reading"
    if "音" in d and "쓰" in d and "漢字語" in d: return "reading"
    if "알맞은漢字" in d: return "hunum-mc"
    if "해당하는漢字" in d: return "meaning-mc"
    if "訓" in d and "쓰" in d: return "hunum"
    return "other"


SPEC = {"8": (50, 35, 50), "7II": (60, 42, 50), "7": (70, 49, 50),
        "6II": (80, 56, 50), "6": (90, 63, 50), "5II": (100, 70, 50),
        "5": (100, 70, 50), "4II": (100, 70, 50), "4": (100, 70, 50)}
MC_TYPES = {"hunum-mc", "eum-mc", "hun-mc", "meaning-mc", "word-mc", "synonym", "homophone", "idiom", "antonym"}


def parse_file(path, grade, rnd, date):
    total, pas, minutes = SPEC.get(grade, (100, 70, 50))
    qpages, apages = split_pages(page_texts(path))
    sections, items = parse_questions(qpages)
    ans = parse_answers(apages)
    by_n = {it["n"]: it for it in items}

    def sec_of(n):
        for s in sections:
            if s["range"][0] <= n <= s["range"][1]:
                return s
        return None

    for s in sections:
        s["optmap"] = parse_option_map(s["desc"])
        s["type"] = classify(s["desc"])

    out, missing = [], []
    for n in range(1, total + 1):
        it, s = by_n.get(n), sec_of(n)
        if it is None:
            missing.append([n, "noitem"]); continue
        if s is None:
            missing.append([n, "nosec"]); continue
        if n not in ans:
            missing.append([n, "noans"]); continue
        body = re.sub(r"\s+", " ", " ".join(x for x in it["lines"] if x.strip())).strip()
        sym, txt = norm_answer(ans[n])
        q = {"n": n, "t": s["type"], "q": body, "a": txt}
        if sym:
            q["pick"] = sym
            if s["optmap"]:
                q["opts"] = s["optmap"]
        # 앱에서 풀 수 없는 문항(그림 필순 문제)
        if q["t"] == "stroke-order" or (not body and not q.get("opts")):
            q["skip"] = True
        out.append(q)

    types = {}
    for q in out:
        types[q["t"]] = types.get(q["t"], 0) + 1

    return {
        "id": f"aw-{rnd}-{grade}", "org": "aw", "orgName": "한국어문회",
        "grade": grade, "round": rnd, "date": date,
        "total": total, "pass": pas, "minutes": minutes,
        "source": f"한국어문회 공개 기출문제 제{rnd}회({date}) {grade}",
        "sections": [{"from": s["range"][0], "to": s["range"][1], "type": s["type"],
                      "desc": s["desc"], "opts": s["optmap"]} for s in sections],
        "questions": out,
        "stats": {"kept": len(out), "missing": missing, "types": types,
                  "skipped": sum(1 for q in out if q.get("skip"))},
    }


if __name__ == "__main__":
    os.makedirs("data/exams", exist_ok=True)
    for path in sorted(glob.glob("exams/raw/aw_*_114.pdf")):
        g = re.search(r"aw_(.+)_114", path).group(1)
        d = parse_file(path, g, 114, "2026-08-22")
        with open(f"data/exams/{d['id']}.json", "w", encoding="utf-8") as f:
            json.dump(d, f, ensure_ascii=False, separators=(",", ":"))
        st = d["stats"]
        print(g, "kept", st["kept"], "/", d["total"], "skip", st["skipped"], st["types"])
