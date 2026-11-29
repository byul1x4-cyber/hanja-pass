#!/usr/bin/env python3
"""앱용 데이터 빌드: 어문회 5,978자 + 검정회 1,000자 + 단어 사전."""
import csv, json, re, os, glob

OUT = "data"
os.makedirs(OUT, exist_ok=True)

AW_LEVELS = ["8급", "7급Ⅱ", "7급", "6급Ⅱ", "6급", "5급Ⅱ", "5급", "4급Ⅱ", "4급",
             "3급Ⅱ", "3급", "2급", "1급", "특급Ⅱ", "특급"]
GJ_LEVELS = ["8급", "7급", "6급", "준5급", "5급", "준4급", "4급", "준3급", "3급"]

# 급수별 읽기(누적)·쓰기 배정 수 — 한국어문회 공개 급수배정/합격기준 표
AW_GRADES = [
    # id, label, read, write, new, questions, pass, minutes
    ("8", "8급", 50, 0, 50, 50, 35, 50),
    ("7II", "7급Ⅱ", 100, 0, 50, 60, 42, 50),
    ("7", "7급", 150, 0, 50, 70, 49, 50),
    ("6II", "6급Ⅱ", 225, 50, 75, 80, 56, 50),
    ("6", "6급", 300, 150, 75, 90, 63, 50),
    ("5II", "5급Ⅱ", 400, 225, 100, 100, 70, 50),
    ("5", "5급", 500, 300, 100, 100, 70, 50),
    ("4II", "4급Ⅱ", 750, 400, 250, 100, 70, 50),
    ("4", "4급", 1000, 500, 250, 100, 70, 50),
    ("3II", "3급Ⅱ", 1500, 750, 500, 150, 105, 60),
    ("3", "3급", 1817, 1000, 317, 150, 105, 60),
    ("2", "2급", 2355, 1817, 538, 150, 105, 60),
    ("1", "1급", 3500, 2005, 1145, 200, 160, 90),
    ("TII", "특급Ⅱ", 4918, 2355, 1150, 200, 160, 100),
    ("T", "특급", 5978, 3500, 1328, 200, 160, 100),
]
GJ_GRADES = [
    ("8", "8급", 30, 30, 25, 18, 40),
    ("7", "7급", 50, 20, 25, 18, 40),
    ("6", "6급", 70, 20, 50, 35, 40),
    ("J5", "준5급", 100, 30, 50, 35, 40),
    ("5", "5급", 250, 150, 50, 35, 40),
    ("J4", "준4급", 400, 150, 50, 35, 40),
    ("4", "4급", 600, 200, 50, 35, 40),
    ("J3", "준3급", 800, 200, 50, 35, 40),
    ("3", "3급", 1000, 200, 50, 35, 40),
    ("J2", "준2급", 1500, 500, 100, 70, 60),
    ("2", "2급", 2000, 500, 100, 70, 60),
    ("J1", "준1급", 2500, 500, 150, 105, 90),
    ("1", "1급", 3500, 1000, 150, 105, 90),
    ("S", "사범", 5000, 1500, 150, 105, 90),
]


def parse_meaning(s):
    # "[[['집'], ['가']]]" → [("집","가"), ...]
    try:
        data = json.loads(s.replace("'", '"'))
    except Exception:
        return []
    out = []
    for item in data:
        try:
            hun, eum = item[0], item[1]
            out.append(("/".join(hun), eum[0] if eum else ""))
        except Exception:
            continue
    return out


def build_aw():
    rows = list(csv.DictReader(open("data-src/hanja.csv", encoding="utf-8")))
    lv = {l: i for i, l in enumerate(AW_LEVELS)}
    chars = []
    for r in rows:
        c = r["hanja"]
        m = parse_meaning(r["meaning"])
        hun = m[0][0] if m else ""
        eum = r["main_sound"] or (m[0][1] if m else "")
        alt = []
        for h, e in m[1:]:
            alt.append(h + " " + e)
        chars.append([c, lv[r["level"]], hun, eum, r["radical"], int(r["total_strokes"]), alt])
    return {"name": "한국어문회", "exam": "전국한자능력검정시험",
            "levels": AW_LEVELS, "grades": AW_GRADES, "chars": chars}


def build_gj(aw_by_char):
    lv = {l: i for i, l in enumerate(GJ_LEVELS)}
    chars, words = [], {}
    for i, l in enumerate(GJ_LEVELS):
        key = ["8", "7", "6", "jun5", "5", "jun4", "4", "jun3", "3"][i]
        d = json.load(open(f"data-src/geomjeong/grade-{key}.json", encoding="utf-8"))
        for ch in d["chars"]:
            c = ch["c"]
            aw = aw_by_char.get(c)
            chars.append([c, lv[l], ch["hun"], ch["eum"], aw[4] if aw else "",
                          aw[5] if aw else None,
                          ch.get("alt") or []])
            for w in ch.get("words", []):
                h = w.get("h") or ""
                if not h or not re.fullmatch(r"[\u4e00-\u9fff]+", h):
                    continue
                words.setdefault(h, [w["w"], w.get("d", "")])
    return {"name": "대한검정회", "exam": "한자급수자격검정",
            "levels": GJ_LEVELS, "grades": GJ_GRADES, "chars": chars}, words


def main():
    aw = build_aw()
    aw_by_char = {c[0]: c for c in aw["chars"]}
    gj, words = build_gj(aw_by_char)

    json.dump(aw, open(f"{OUT}/aw.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    json.dump(gj, open(f"{OUT}/gj.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    wl = [[v[0], k, v[1]] for k, v in words.items() if v[1]]
    json.dump(wl, open(f"{OUT}/words.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))

    print("aw chars", len(aw["chars"]), "gj chars", len(gj["chars"]), "words", len(wl))
    # 급수별 커버리지 점검
    for name, d in (("aw", aw), ("gj", gj)):
        for g in d["grades"]:
            gid, read = g[0], g[2]
            lab = next(x[1] for x in d["grades"] if x[0] == gid)
            if lab not in d["levels"]:
                print(f"  {name} {gid}: 배정한자 목록 없음")
                continue
            idx = d["levels"].index(lab)
            scope = {c[0] for c in d["chars"] if c[1] <= idx}
            n = sum(1 for w in wl if all(ch in scope for ch in w[1]) and len(w[1]) >= 2)
            print(f"  {name} {gid}: scope {len(scope)} chars, words {n}")


if __name__ == "__main__":
    main()
