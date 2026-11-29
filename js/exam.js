/* 한자패스 시험 — 실제 기출 · 예상 모의고사 · 쓰기 시험 */
(function () {
  "use strict";
  const HP = window.HP;
  const E = HP.esc;
  const SYMS = ["①","②","③","④","⑤","⑥","⑦","⑧","⑨","⑩","⑪","⑫"];

  const TYPE_LABEL = {
    reading: "독음", hunum: "훈음", hunum2hanja: "훈음→한자", yakja: "약자",
    antonym: "반의어", synonym: "유의어", homophone: "동음이의어", definition: "뜻풀이",
    idiom: "성어 완성", "write-word": "한자 쓰기", "hunum-mc": "훈음 고르기",
    "hun-mc": "훈 고르기", "eum-mc": "음 고르기", "meaning-mc": "한자 고르기",
    "word-mc": "한자어 찾기", other: "기타", "stroke-order": "필순", write: "쓰기", mc: "객관식"
  };
  HP.TYPE_LABEL = TYPE_LABEL;

  // ── 범위 데이터 ─────────────────────
  function scopeData() {
    const chars = HP.scope().chars;
    const set = new Set(chars.map(c => c.c));
    const words = HP.wordsIn(set, 2, 4);
    const groups = new Map();
    words.forEach(w => {
      if (!groups.has(w.hangul)) groups.set(w.hangul, []);
      groups.get(w.hangul).push(w);
    });
    const homo = [...groups.values()].filter(g => new Set(g.map(x => x.hanja)).size >= 2);
    return { chars, set, words, groups, homo };
  }

  function mkMC(prompt, correct, wrongs, meta) {
    const opts = HP.shuffle([correct, ...wrongs]).map((txt, i) => ({ s: SYMS[i], txt }));
    const pick = opts.find(o => o.txt === correct).s;
    return Object.assign({ mode: "mc", prompt, opts, pick, a: correct }, meta || {});
  }

  const G = {
    reading(cx) {
      if (!cx.words.length) return null;
      const w = HP.pick(cx.words);
      const wrongs = HP.uniq(HP.shuffle(cx.words).map(x => x.hangul).filter(h => h !== w.hangul)).slice(0, 3);
      return mkMC('다음 한자어의 독음을 쓰세요.<span class="big-hanja">' + w.hanja + "</span>", w.hangul, wrongs, { t: "reading", mode: "text", note: w.hanja + " — " + w.def });
    },
    hunum(cx) {
      const c = HP.pick(cx.chars);
      return { t: "hunum", mode: "text", prompt: "다음 한자의 훈과 음을 쓰세요." + '<span class="big-hanja">' + c.c + "</span>", a: c.h + " " + c.e, char: c.c, note: c.h + " " + c.e + (c.r ? " · 부수 " + c.r : "") };
    },
    hunum2hanja(cx) {
      const c = HP.pick(cx.chars);
      return { t: "hunum2hanja", mode: "write", prompt: "다음 훈과 음을 가진 한자를 쓰세요." + '<span class="big-hanja" style="font-size:30px;font-family:var(--sans);font-weight:800">' + E(c.h) + " " + E(c.e) + "</span>", a: c.c, char: c.c, note: c.h + " " + c.e };
    },
    hunumMC(cx) {
      const c = HP.pick(cx.chars);
      const wrongs = HP.uniq(HP.shuffle(cx.chars).filter(x => x.c !== c.c).map(x => x.h + " " + x.e)).slice(0, 3);
      return mkMC("다음 한자의 훈음으로 알맞은 것은?" + '<span class="big-hanja">' + c.c + "</span>", c.h + " " + c.e, wrongs, { t: "hunum-mc", char: c.c });
    },
    hunMC(cx) {
      const c = HP.pick(cx.chars);
      const wrongs = HP.uniq(HP.shuffle(cx.chars).filter(x => x.c !== c.c).map(x => x.h)).slice(0, 3);
      return mkMC("다음 한자의 훈으로 알맞은 것은?" + '<span class="big-hanja">' + c.c + "</span>", c.h, wrongs, { t: "hun-mc", char: c.c });
    },
    eumMC(cx) {
      const c = HP.pick(cx.chars);
      const wrongs = HP.uniq(HP.shuffle(cx.chars).filter(x => x.c !== c.c).map(x => x.e)).slice(0, 3);
      return mkMC("다음 한자의 음으로 알맞은 것은?" + '<span class="big-hanja">' + c.c + "</span>", c.e, wrongs, { t: "eum-mc", char: c.c });
    },
    wordMC(cx) {
      const w = HP.pick(cx.words.filter(x => x.len >= 2));
      if (!w) return null;
      const wrongs = HP.uniq(HP.shuffle(cx.words).filter(x => x.hanja !== w.hanja).map(x => x.hanja)).slice(0, 3);
      return mkMC('다음 말을 한자로 바르게 쓴 것을 고르세요.<div style="margin-top:10px;font-size:17px;font-weight:700">' + E(w.hangul) + "</div>", w.hanja, wrongs, { t: "word-mc", note: w.hanja + "(" + w.hangul + ") — " + w.def });
    },
    meaningMC(cx) {
      const w = HP.pick(cx.words);
      if (!w) return null;
      const wrongs = HP.uniq(HP.shuffle(cx.words).filter(x => x.hangul !== w.hangul).map(x => x.hangul)).slice(0, 3).map(h => h);
      const opts = HP.shuffle([w.hangul, ...wrongs]).map((txt, i) => ({ s: SYMS[i], txt }));
      return { t: "meaning-mc", mode: "mc", prompt: "다음 한자어의 독음으로 알맞은 것은?" + '<span class="big-hanja">' + w.hanja + "</span>", opts, pick: opts.find(o => o.txt === w.hangul).s, a: w.hangul, note: w.hanja + " — " + w.def };
    },
    antonym(cx) {
      const pairs = (HP.data.pairs.antonyms || []).filter(p => cx.set.has(p[0]) && cx.set.has(p[1]));
      if (!pairs.length) return null;
      const p = HP.pick(pairs);
      const [a, b] = Math.random() < 0.5 ? p : [p[1], p[0]];
      const wrongs = HP.uniq(HP.shuffle(cx.chars).map(x => x.c).filter(c => c !== b && c !== a)).slice(0, 3);
      return mkMC("다음 한자와 뜻이 반대(또는 상대)되는 한자를 고르세요." + '<span class="big-hanja">' + a + " ↔ ( ? )</span>", b, wrongs, { t: "antonym", char: a });
    },
    synonym(cx) {
      const pairs = (HP.data.pairs.synonyms || []).filter(p => cx.set.has(p[0]) && cx.set.has(p[1]));
      if (!pairs.length) return null;
      const p = HP.pick(pairs);
      const [a, b] = Math.random() < 0.5 ? p : [p[1], p[0]];
      const wrongs = HP.uniq(HP.shuffle(cx.chars).map(x => x.c).filter(c => c !== b && c !== a)).slice(0, 3);
      return mkMC("다음 한자와 뜻이 같거나 비슷한 한자를 고르세요." + '<span class="big-hanja">' + a + " ↔ ( ? )</span>", b, wrongs, { t: "synonym", char: a });
    },
    homophone(cx) {
      if (!cx.homo.length) return null;
      const g = HP.pick(cx.homo);
      const right = HP.pick(g);
      const others = HP.uniq(g.filter(x => x.hanja !== right.hanja).map(x => x.hanja));
      const wrongs = HP.uniq([...others, ...HP.shuffle(cx.words).filter(x => x.hangul !== g[0].hangul).map(x => x.hanja)]).slice(0, 3);
      return mkMC('뜻에 맞는 동음이의어를 고르세요.<div style="margin-top:10px;font-size:14px;color:var(--ink-2)">' + E(g[0].hangul) + " — " + E(right.def).slice(0, 44) + "</div>", right.hanja, wrongs, { t: "homophone" });
    },
    definition(cx) {
      const w = HP.pick(cx.words.filter(x => x.def));
      if (!w) return null;
      const wrongs = HP.uniq(HP.shuffle(cx.words).filter(x => x.hanja !== w.hanja).map(x => x.hanja)).slice(0, 3);
      return mkMC('다음 뜻에 맞는 한자어를 고르세요.<div style="margin-top:10px;font-size:14px;color:var(--ink-2)">' + E(w.def).slice(0, 60) + "</div>", w.hanja, wrongs, { t: "definition" });
    },
    idiom(cx) {
      const list = (HP.data.idioms || []).filter(x => [...x[0]].every(ch => cx.set.has(ch)));
      if (!list.length) return null;
      const it = HP.pick(list);
      const chars = [...it[0]];
      const idx = Math.floor(Math.random() * 4);
      const blanked = chars.map((c, i) => (i === idx ? "□" : c)).join("");
      const answer = chars[idx];
      const wrongs = HP.uniq(HP.shuffle(cx.chars).map(x => x.c).filter(c => c !== answer)).slice(0, 3);
      return mkMC('다음 성어가 되도록 ( ) 안에 들어갈 한자를 고르세요.<span class="big-hanja" style="font-size:46px">' + blanked + "</span><div class=\"tiny muted\">" + E(it[1]) + "</div>", answer, wrongs, { t: "idiom", note: it[0] + " " + it[1] + " — " + it[2] });
    },
    yakja(cx) {
      const pool = Object.keys(HP.data.yakja || {}).filter(c => cx.set.has(c));
      if (!pool.length) return null;
      const c = HP.pick(pool);
      const right = HP.data.yakja[c];
      const wrongs = HP.uniq(HP.shuffle(Object.values(HP.data.yakja)).filter(v => v !== right)).slice(0, 3);
      return mkMC("다음 한자의 약자(획수를 줄인 한자)로 알맞은 것은?" + '<span class="big-hanja">' + c + "</span>", right, wrongs, { t: "yakja", char: c, note: c + "의 약자 → " + right });
    },
    radical(cx) {
      const pool = cx.chars.filter(c => c.r);
      if (!pool.length) return null;
      const c = HP.pick(pool);
      const wrongs = HP.uniq(HP.shuffle(pool).filter(x => x.r !== c.r).map(x => x.r)).slice(0, 3);
      return mkMC("다음 한자의 부수로 알맞은 것은?" + '<span class="big-hanja">' + c.c + "</span>", c.r, wrongs, { t: "radical", char: c.c });
    },
    strokes(cx) {
      const pool = cx.chars.filter(c => c.s);
      if (!pool.length) return null;
      const c = HP.pick(pool);
      const set = new Set([c.s]);
      while (set.size < 4) { const d = c.s + (Math.floor(Math.random() * 9) - 4); if (d > 0) set.add(d); }
      const nums = [...set];
      const opts = HP.shuffle(nums).map((n, i) => ({ s: SYMS[i], txt: n + "획" }));
      return { t: "strokes", mode: "mc", prompt: "다음 한자의 총 획수로 알맞은 것은?" + '<span class="big-hanja">' + c.c + "</span>", opts, pick: opts.find(o => o.txt === c.s + "획").s, a: c.s + "획", char: c.c };
    },
    writeword(cx) {
      const pool = cx.words.filter(w => w.len >= 2 && w.len <= 3);
      if (!pool.length) return null;
      const w = HP.pick(pool);
      return { t: "write-word", mode: "write", prompt: '다음 뜻에 해당하는 한자어를 한자로 쓰세요.<div style="margin-top:10px;font-size:15px">' + E(w.def).slice(0, 50) + '</div><div class="tiny muted" style="margin-top:4px">' + E(w.hangul) + "</div>", a: w.hanja, note: w.hanja + "(" + w.hangul + ")" };
    }
  };

  // ── 모의고사 구성 ────────────────────
  const GEN_OF = {
    reading: "reading", hunum: "hunum", hunum2hanja: "hunum2hanja", yakja: "yakja",
    antonym: "antonym", synonym: "synonym", homophone: "homophone", definition: "definition",
    idiom: "idiom", "write-word": "writeword", "hunum-mc": "hunumMC", "hun-mc": "hunMC",
    "eum-mc": "eumMC", "meaning-mc": "meaningMC", "word-mc": "wordMC", other: "reading"
  };
  const FALLBACK_5 = [
    ["reading", 35], ["hunum", 23], ["hunum2hanja", 5], ["yakja", 3], ["antonym", 3],
    ["synonym", 3], ["homophone", 3], ["word-mc", 3], ["idiom", 4], ["write-word", 15]
  ];
  const FALLBACK_GJ_SMALL = [["reading", 8], ["hunum", 6], ["hunum-mc", 5], ["word-mc", 3], ["idiom", 2], ["yakja", 1]];
  const FALLBACK_GJ = [["reading", 15], ["hunum", 10], ["hunum-mc", 8], ["word-mc", 5], ["antonym", 3], ["synonym", 2], ["definition", 3], ["yakja", 2], ["idiom", 2]];

  function composition() {
    const g = HP.grade();
    if (HP.state.org === "gj") {
      if (!HP.hasGradeData()) return null;
      if (g.total === 25) return FALLBACK_GJ_SMALL.slice();
      return FALLBACK_GJ.slice();
    }
    const real = HP.data.exams.find(e => e.org === "aw" && e.grade === g.id && e.round === 114);
    let base = null;
    if (real && real.comp && real.comp.length) {
      const counts = {};
      real.comp.forEach(([t, n]) => { counts[t] = (counts[t] || 0) + n; });
      base = Object.entries(counts).map(([t, n]) => [t, n]);
    }
    if (!base || !base.length) base = FALLBACK_5.map(x => x.slice());
    // 문항 수에 맞게 비율 조정
    const sum = base.reduce((s, x) => s + x[1], 0);
    if (sum === g.total) return base;
    const scaled = base.map(([t, n]) => [t, n / sum * g.total]);
    const out = scaled.map(([t, n]) => [t, Math.floor(n)]);
    let left = g.total - out.reduce((s, x) => s + x[1], 0);
    const order = scaled.map(([t, n], i) => [i, n - Math.floor(n)]).sort((a, b) => b[1] - a[1]);
    for (let k = 0; left > 0; k++, left--) out[order[k % order.length][0]][1]++;
    return out;
  }

  function buildMock() {
    const comp = composition();
    if (!comp) return null;
    const cx = scopeData();
    const qs = [], used = new Set();
    comp.forEach(([type, n]) => {
      const gen = GEN_OF[type] || type;
      for (let i = 0; i < n; i++) {
        let q = null, tries = 0;
        while (tries++ < 12) {
          const cand = G[gen] ? G[gen](cx) : null;
          if (!cand) break;
          const key = gen + ":" + (cand.a || "") + "|" + (cand.prompt || "").slice(-24);
          if (used.has(key)) continue;
          used.add(key); q = cand; break;
        }
        if (!q) q = G.reading(cx);
        if (q) qs.push(q);
      }
    });
    while (qs.length < HP.grade().total) { const q = G.reading(cx); if (!q) break; qs.push(q); }
    return qs.slice(0, HP.grade().total);
  }

  function buildWriteExam(n) {
    const scope = HP.writeScope().length ? HP.writeScope() : HP.newChars();
    if (!scope.length) return [];
    const chosen = HP.shuffle(scope).slice(0, Math.min(n, scope.length));
    return chosen.map(c => {
      const words = HP.wordsForChar(c.c).filter(w => w.len >= 2 && w.len <= 4);
      let extra = "";
      if (words.length) {
        const w = HP.pick(words);
        const idx = w.hanja.indexOf(c.c);
        if (idx >= 0 && w.hangul.length === w.hanja.length) {
          const hb = w.hangul.slice(0, idx) + "□" + w.hangul.slice(idx + 1);
          const hb2 = w.hanja.slice(0, idx) + "□" + w.hanja.slice(idx + 1);
          extra = '<div class="tiny muted" style="margin-top:10px;font-size:15px">' + E(hb) + "(" + hb2 + ")</div>";
        }
      }
      return {
        t: "write", mode: "write",
        prompt: '훈음과 단어를 보고 한자를 쓰세요.<span class="big-hanja" style="font-size:34px;font-family:var(--serif);font-weight:800">' + E(c.h) + " " + E(c.e) + "</span>" + extra,
        a: c.c, char: c.c, note: c.h + " " + c.e + (c.r ? " · 부수 " + c.r : "")
      };
    });
  }

  // ── 시험 화면 ───────────────────────
  HP.routes.run = {
    title: "시험",
    render(r) {
      return '<div id="examRoot"></div>';
    },
    mount(r, view) {
      const root = view.querySelector("#examRoot");
      let cfg = null;
      if (r.params.id) {
        root.innerHTML = '<div class="loading"><div class="spin"></div><div>기출문제를 불러오는 중…</div></div>';
        HP.loadExam(r.params.id).then(() => {
          const c = HP.realExamConfig(r.params.id);
          if (!c) { root.innerHTML = '<div class="empty">기출문제를 찾을 수 없습니다</div>'; return; }
          start(c, root);
        }).catch(e => { root.innerHTML = '<div class="empty"><b>기출문제를 불러오지 못했습니다</b>' + HP.esc(e.message) + "</div>"; });
        return;
      }
      if (r.params.mock) {
        const qs = buildMock();
        if (!qs) { root.innerHTML = '<div class="empty"><b>이 급수는 예상문제를 만들 자료가 없습니다</b>배정한자 자료가 준비된 급수를 선택해 주세요.</div><a class="btn block" href="#/exam">돌아가기</a>'; return; }
        const g = HP.grade();
        cfg = { mode: "mock", title: "실전 모의고사", gradeLabel: g.label, minutes: g.minutes, pass: g.pass, questions: qs, source: "예상문제 (실제 출제 비중 반영)" };
      } else if (r.params.quiz) {
        const key = r.params.quiz;
        const cx = scopeData();
        const qs = [];
        const used = new Set();
        const wantQ = Math.max(5, Math.min(100, (HP.settings ? HP.settings().quizCount : 20) || 20));
        for (let k = 0; k < wantQ; k++) {
          let cand = null;
          for (let t = 0; t < 8 && !cand; t++) {
            const q = G[key] ? G[key](cx) : null;
            if (!q) break;
            const sig = (q.a || "") + (q.prompt || "").slice(-16);
            if (used.has(sig)) continue;
            used.add(sig); cand = q;
          }
          if (!cand) break;
          qs.push(cand);
        }
        if (!qs.length) { root.innerHTML = '<div class="empty"><b>이 유형은 만들 자료가 부족합니다</b></div><a class="btn block" href="#/quiz">돌아가기</a>'; return; }
        const g = HP.grade();
        cfg = { mode: "quiz", title: "유형별 퀴즈 · " + (QUIZ_TYPES.find(t => t[0] === key) || ["", key])[1], gradeLabel: g.label, minutes: 0, pass: Math.ceil(qs.length * 0.7), questions: qs, source: "유형별 집중 퀴즈 " + qs.length + "문항" };
      } else if (r.params.write) {
        const n = parseInt(r.params.n || "20", 10);
        const qs = buildWriteExam(n);
        if (!qs.length) { root.innerHTML = '<div class="empty"><b>쓰기 범위가 없습니다</b>8급·7급Ⅱ·7급은 쓰기 문제가 출제되지 않습니다.</div>'; return; }
        const g = HP.grade();
        cfg = { mode: "write", title: "쓰기 시험", gradeLabel: g.label, minutes: 0, pass: Math.ceil(qs.length * 0.7), questions: qs, source: "쓰기 출제 범위 " + qs.length + "문항" };
      }
      if (!cfg) { root.innerHTML = '<div class="empty">시험을 찾을 수 없습니다</div>'; return; }
      start(cfg, root);
    }
  };

  HP.loadExam = async function (id) {
    HP._examCache = HP._examCache || {};
    if (!HP._examCache[id]) {
      const res = await fetch("data/exams/" + id + ".json?v=" + HP.BUILD);
      if (!res.ok) throw new Error("기출 자료 " + res.status);
      HP._examCache[id] = await res.json();
    }
    return HP._examCache[id];
  };

  HP.realExamConfig = function (id) {
    const meta = HP.data.exams.find(e => e.id === id);
    if (!meta) return null;
    const data = HP._examCache && HP._examCache[id];
    if (!data) return null;
    const qs = data.questions.map(q => {
      const symIdx = ch => { const k = SYMS.indexOf(ch); return k < 0 ? 99 : k; };
      const opts = q.opts ? Object.keys(q.opts).sort((a, b) => symIdx(a) - symIdx(b)).map(s => ({ s, txt: q.opts[s] })) : null;
      let mode = "text";
      if (q.pick && opts) mode = "mc";
      else if (/[\u4e00-\u9fff]/.test(q.a || "") && q.t !== "reading") mode = "write";
      const sec = (data.sections || []).find(s => q.n >= s.from && q.n <= s.to);
      let instr = sec ? String(sec.desc || "").split("<보기>")[0].trim() : "";
      instr = instr.replace(/\s+/g, " ");
      let body = q.q || "";
      if (q.t === "write-word" && q.a) {
        const reading = [...q.a].map(ch => {
          const rec = HP.data.aw.byChar.get(ch) || HP.data.gj.byChar.get(ch);
          return rec ? rec.e : "";
        }).join("");
        if (reading && body.indexOf(reading) >= 0) {
          body = body.replace(reading, '<u class="hl">' + reading + "</u>");
        }
      }
      const prompt = (instr ? '<div class="tiny muted" style="margin-bottom:8px;line-height:1.45">' + HP.esc(instr) + "</div>" : "") + body;
      return {
        t: q.t, mode, prompt, a: q.a, pick: q.pick, opts, skip: !!q.skip,
        note: q.note || (q.t === "hunum" ? "정답: " + q.a : "")
      };
    });
    return {
      mode: "real", id, title: "제" + data.round + "회 " + (meta.gradeLabel || data.grade) + " 기출", round: data.round,
      gradeLabel: meta.gradeLabel || data.grade, minutes: data.minutes, pass: data.pass, total: data.total,
      questions: qs, source: data.source, date: data.date
    };
  };

  // 기출 파일 로딩 후 실행


  function start(cfg, root) {
    const qs = cfg.questions;
    const n = qs.length;
    let i = 0, answers = new Array(n).fill(null), done = false, left = (cfg.minutes || 0) * 60;
    const inks = new Array(n).fill(null);   // 문항별 사용자가 쓴 획(내 글씨 보존)
    let timer = null;
    const state = { cfg, answers, qs };

    // iOS 키보드: visualViewport가 줄면 카드 최소높이를 풀고 버튼을 화면 안으로
    const vv = window.visualViewport;
    function onVV() {
      if (!document.body.contains(root)) return;
      const kb = !!(vv && vv.height < window.innerHeight - 120);
      document.body.classList.toggle("kb-open", kb);
      if (kb) { const f = root.querySelector(".qfoot"); if (f) ensureVisible(f); }
    }
    if (vv) vv.addEventListener("resize", onVV);
    HP._cleanups = HP._cleanups || [];
    HP._cleanups.push(() => {
      if (vv) vv.removeEventListener("resize", onVV);
      document.body.classList.remove("kb-open");
    });

    function header() {
      return '<div class="exam-top"><button class="pill" id="btnList">☰ 목록</button><span class="pill">' + E(cfg.mode === "real" ? cfg.gradeLabel + " 기출 " + (cfg.round || "") + "회" : cfg.title) + "</span>" +
        (cfg.minutes ? '<span class="timer" id="timer">' + HP.fmtTime(left) + "</span>" : "<span class=\"timer\">연습</span>") + "</div>" +
        '<div class="qbar"><i id="qbar" style="width:0%"></i></div>';
    }
    // ── 문제 카드 렌더 (버튼은 항상 입력창·선택지 바로 아래) ──
    function feedbackInner(q, st) {
      return (st.correct === true ? "✔ 정답입니다." : st.correct === false ? "✕ 틀렸습니다." : "채점 제외") +
        (q.mode !== "write" || st.revealed ? '<div style="margin-top:6px">정답 <span class="ans">' + E(q.pick && q.opts ? (q.pick + " " + (q.opts.find(o => o.s === q.pick) || {}).txt) : q.a) + "</span>" + (q.note && q.note !== "정답: " + q.a ? '<div class="tiny muted" style="margin-top:6px;line-height:1.55">' + E(q.note) + "</div>" : "") + "</div>" : "");
    }
    function feedbackHTML(q, st) { return '<div class="feedback">' + feedbackInner(q, st) + "</div>"; }

    function footHTML(q, st) {
      let f = '<div class="qfoot"><button class="btn ghost" id="btnPrev">이전</button>';
      if (q.mode === "text" && !st) f += '<button class="btn" id="btnSubmit">확인</button>';
      else if (q.mode === "write" && !st) f += '<button class="btn" id="btnWriteDone">다 썼어요</button>';
      else f += '<button class="btn" id="btnNext">' + (i === n - 1 ? "결과 보기" : "다음 문제") + "</button>";
      return f + "</div>";
    }

    function answerHTML(q, st) {
      if (q.mode === "mc") {
        return '<div class="qopts">' + q.opts.map(o => {
          let cls = "";
          if (st) {
            if (o.s === q.pick) cls = "ok";
            else if (o.s === st.pick) cls = "no";
          }
          return '<button class="qopt ' + cls + '" data-opt="' + o.s + '"' + (st ? " disabled" : "") + '><span class="num">' + o.s + "</span><span class=\"txt\"><span class=\"han\">" + E(o.txt) + "</span></span></button>";
        }).join("") + "</div>";
      }
      if (q.mode === "text") {
        return '<div class="input-wrap"><input id="ansInput" type="text" lang="ko" inputmode="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="' + (st ? "next" : "done") + '" placeholder="답을 입력하세요" value="' + (st && st.text ? E(st.text) : "") + '"' + (st ? " readonly" : "") + "></div>";
      }
      if (q.mode === "write") {
        // 정답 한자 수만큼 쓰기 칸을 나누어 만든니다 (特別 → 2칸)
        const ncell = Math.max(1, Math.min(4, answerChars(q).length || 1));
        const cw = ncell === 1 ? 200 : ncell === 2 ? 148 : ncell === 3 ? 108 : 86;
        let cells = "";
        for (let k = 0; k < ncell; k++) {
          cells += '<div class="writer__stage" style="width:min(' + Math.floor(84 / ncell) + 'vw,' + cw + 'px)"><div class="writer__grid"><i></i></div><div class="pad-host" data-cell="' + k + '" style="position:absolute;inset:0"></div></div>';
        }
        return '<div class="writer qwriter"><div class="qwriter__cells' + (ncell > 1 ? " multi" : "") + '">' + cells + '</div></div>' +
          '<div class="row qwriter__tools"><button class="tool" id="wUndo">되돌리기</button><button class="tool" id="wClear">지우기</button><button class="tool" id="wReveal">정답 보기</button></div>';
      }
      return "";
    }

    function render() {
      const q = qs[i];
      const st = answers[i];
      const keepFocus = !!(document.activeElement && document.activeElement.id === "ansInput");
      let body = '<div class="qcard' + (q.mode === "write" ? " qcard--write" : "") + '">' +
        '<div class="qhead"><span class="n">' + (i + 1) + "</span><span class=\"type\">" + (TYPE_LABEL[q.t] || "") + "</span><span style=\"margin-left:auto\">" + (i + 1) + " / " + n + "</span></div>";
      body += '<div class="qtext">' + q.prompt + "</div>";
      if (q.skip) {
        body += '<div class="feedback" style="margin-top:14px">이 문항은 시험지에 그림으로 실린 문제(필순)라 앱에서는 풀 수 없습니다. 채점에서 제외됩니다.</div>';
      } else {
        body += answerHTML(q, st);
      }
      const fb = st && st.graded ? feedbackHTML(q, st) : "";
      const foot = footHTML(q, st);
      // 주관식은 입력창 바로 아래에 확인/다음 버튼, 피드백은 그 아래
      body += (q.mode === "text" && !q.skip) ? foot + fb : fb + foot;
      body += "</div>";
      root.innerHTML = header() + body;
      root.querySelector("#qbar").style.width = ((i + 1) / n * 100) + "%";
      bind(keepFocus);
    }

    // 키보드가 올라와도 버튼이 화면 안(visualViewport)에 들어오게
    function ensureVisible(el) {
      if (!el) return;
      const vv = window.visualViewport;
      const top = vv ? vv.offsetTop : window.scrollY;
      const h = vv ? vv.height : window.innerHeight;
      const r = el.getBoundingClientRect();
      const m = 14;
      if (r.bottom > top + h - m) window.scrollBy(0, r.bottom - (top + h - m));
      else if (r.top < top + 8) window.scrollBy(0, r.top - top - 8);
    }

    function focusInput() {
      const inp = root.querySelector("#ansInput");
      if (!inp) return;
      const go = () => { try { inp.focus({ preventScroll: true }); } catch (e) {} };
      go();
      requestAnimationFrame(go);
      setTimeout(go, 90);
      setTimeout(() => { const f = root.querySelector(".qfoot"); if (f) ensureVisible(f); }, 280);
    }

    function goNext() {
      if (i === n - 1) finish();
      else { i++; render(); }
    }

    // 채점 결과를 '다시 그리지 않고' 제자리에서 반영 → 포커스/키보드 유지
    function gradeTextInPlace(q, ok) {
      const inp = root.querySelector("#ansInput");
      const foot = root.querySelector(".qfoot");
      if (!inp || !foot) return false;
      try { inp.readOnly = true; } catch (e) { return false; }
      inp.setAttribute("enterkeyhint", "next");
      inp.classList.add("graded");
      const sub = foot.querySelector("#btnSubmit");
      if (sub) {
        const b = document.createElement("button");
        b.className = "btn";
        b.id = "btnNext";
        b.textContent = i === n - 1 ? "결과 보기" : "다음 문제";
        b.addEventListener("click", goNext);
        sub.replaceWith(b);
      }
      const fb = document.createElement("div");
      fb.className = "feedback";
      fb.innerHTML = feedbackInner(q, answers[i]);
      foot.after(fb);
      setTimeout(() => ensureVisible(fb), 40);
      setTimeout(() => { const f = root.querySelector(".qfoot"); if (f) ensureVisible(f); }, 220);
      try { inp.focus({ preventScroll: true }); } catch (e) {}
      return true;
    }

    function bind(keepFocus) {
      const q = qs[i];
      const lb = root.querySelector("#btnList");
      if (lb) lb.addEventListener("click", openList);
      root.querySelectorAll("[data-opt]").forEach(b => b.addEventListener("click", () => {
        if (answers[i]) return;
        const pick = b.dataset.opt;
        answers[i] = { pick, graded: true, correct: pick === q.pick };
        if (answers[i].correct === false) recordWrong(q, pick);
        render();
      }));
      const inp = root.querySelector("#ansInput");
      if (inp) {
        inp.addEventListener("keydown", e => {
          if (e.key !== "Enter" && e.keyCode !== 13) return;
          if (e.isComposing || e.keyCode === 229) return;   // 한글 조합 중 엔터는 무시
          e.preventDefault();
          if (answers[i]) goNext(); else submitText();
        });
        if (!answers[i] || keepFocus) focusInput();
      }
      const sub = root.querySelector("#btnSubmit");
      if (sub) sub.addEventListener("click", submitText);
      const next = root.querySelector("#btnNext");
      if (next) next.addEventListener("click", goNext);
      const prev = root.querySelector("#btnPrev");
      if (prev) prev.addEventListener("click", () => { if (i > 0) { i--; render(); } });
      const wd = root.querySelector("#btnWriteDone");
      if (wd) wd.addEventListener("click", () => selfGrade(q));
      if (root.querySelector(".pad-host")) {
        const cells = Array.prototype.slice.call(root.querySelectorAll(".pad-host"));
        const pads = [];
        let active = 0;
        const saved = Array.isArray(inks[i]) ? inks[i] : (inks[i] ? [inks[i]] : []);
        cells.forEach(h => {
          const k = parseInt(h.dataset.cell, 10) || 0;
          const pad = HP.pad(h, { onStrokeEnd: () => { inks[i] = pads.map(p => p.strokes()); } });
          if (saved[k] && saved[k].length) pad.restore(saved[k]);
          h.addEventListener("pointerdown", () => { active = k; }, true);
          pads.push(pad);
        });
        inks[i] = pads.map(p => p.strokes());
        HP._cleanups = HP._cleanups || []; HP._cleanups.push(() => pads.forEach(p => p.destroy()));
        root.querySelector("#wUndo").addEventListener("click", () => { pads[active].undo(); inks[i] = pads.map(p => p.strokes()); });
        root.querySelector("#wClear").addEventListener("click", () => { pads[active].clear(); inks[i] = pads.map(p => p.strokes()); });
        root.querySelector("#wReveal").addEventListener("click", () => selfGrade(q));
      }
      if (q.skip) { answers[i] = answers[i] || { graded: true, correct: null, skip: true }; }
    }

    function openList() {
      const cells = qs.map((qq, k) => {
        const a = answers[k];
        const cls = qq.skip ? "skip" : a && a.correct === true ? "ok" : a && a.correct === false ? "no" : (k === i ? "cur" : "");
        return '<button class="qnum ' + cls + '" data-jump="' + k + '">' + (k + 1) + "</button>";
      }).join("");
      HP.sheet('<div class="sheet__title">문제 목록</div><div class="sheet__sub">' + n + "문항 · 눌러서 이동</div>" +
        '<div class="qgrid">' + cells + "</div>" +
        '<div class="row tiny muted" style="justify-content:center;gap:14px;margin-top:14px"><span>● 푼 문제</span><span style="color:var(--ok)">● 맞음</span><span style="color:var(--red)">● 틀림</span></div>', {
        mount(sheet, close) {
          sheet.addEventListener("click", e => {
            const b = e.target.closest("[data-jump]"); if (!b) return;
            i = parseInt(b.dataset.jump, 10); close(); render();
          });
        }
      });
    }

    function submitText() {
      const q = qs[i], inp = root.querySelector("#ansInput");
      if (!inp || answers[i]) return;
      const val = inp.value.trim();
      if (!val) { HP.toast("답을 입력해 주세요"); try { inp.focus({ preventScroll: true }); } catch (e) {} return; }
      const ok = matchAnswer(val, q);
      answers[i] = { text: val, graded: true, correct: ok };
      if (!ok) recordWrong(q, val);
      // 다시 그리지 않고 제자리에서 채점 → 키보드·포커스 유지(엔터로 바로 다음 문제)
      if (!gradeTextInPlace(q, ok)) render();
    }

    function stripParen(s) { return s.replace(/\([^)]*\)/g, ""); }
    function matchAnswer(input, q) {
      const a = HP.norm(stripParen(q.a || "")), b = HP.norm(stripParen(input));
      if (!a) return false;
      if (a === b) return true;
      const strip = s => s.replace(/[(),·.]/g, "");
      if (strip(a) === strip(b)) return true;
      // 복수 훈음("한국/나라")은 어느 하나만 맞아도 인정
      if (a.includes("/")) {
        const segs = a.split("/");
        const tail = segs[segs.length - 1].replace(/^[^ ]* /, "");
        for (const s of segs) {
          const v = HP.norm(s);
          if (v === b) return true;
        }
        const lastWord = HP.norm(a.split(" ").slice(-1)[0]);
        const bLast = HP.norm(input.split(" ").slice(-1)[0]);
        if (bLast && lastWord && bLast === lastWord && b.length >= 2) return true;
      }
      return false;
    }

    // 정답 문자열 → 복수 정답 목록 ("战/戦" → ["战","戦"], "特別" → ["特別"])
    function answerAlts(q) {
      const raw = String((q.a != null ? q.a : (q.pick && q.opts ? (q.opts.find(o => o.s === q.pick) || {}).txt : "")) || "");
      const clean = raw.replace(/[()（）]/g, " ");
      const alts = clean.split(/[\/,·;]/).map(part => {
        const hs = [...part].filter(ch => /[\u3400-\u9fff\uf900-\ufaff]/.test(ch));
        return hs.length ? hs.join("") : part.replace(/\s+/g, "");
      }).filter(s => s);
      return alts.length ? alts : [raw.trim()];
    }
    function answerChars(q) {
      const alt = answerAlts(q)[0] || "";
      const out = [];
      [...alt].forEach(ch => { if (out.indexOf(ch) < 0) out.push(ch); });
      return out.length ? out : [alt];
    }

    function showAnswerSheet(q, cb, opts) {
      opts = opts || {};
      const alts = answerAlts(q);
      const rawAns = String(q.a || "");
      const label = alts.length > 1 ? alts[0] : rawAns;
      const selfRow = opts.self
        ? '<div class="row" style="margin-top:10px;gap:10px"><button class="btn green" style="flex:1" data-self="1">맞았어요</button>' +
          '<button class="btn ghost" style="flex:1;color:var(--red)" data-self="0">틀렸어요</button></div>'
        : "";
      HP.sheet('<div class="sheet__title">모범 한자</div><div class="hd' + (opts.self ? " hd--self" : "") + '" style="padding-top:4px">' +
        '<div id="ansStages"></div>' +
        (alts.length > 1 ? '<div class="ans-chips" id="ansChips">' + alts.map((c, k) => '<button class="chip-btn' + (k === 0 ? " on" : "") + '" data-ch="' + E(c) + '">' + E(c) + "</button>").join("") + "</div>" : "") +
        '<div class="hd__hun" style="margin-top:10px">' + E(label) + "</div>" +
        '<div class="tiny muted" id="ansHint">획순을 보며 내가 쓴 글자와 비교해 보세요</div></div>' +
        '<div class="row" style="margin-top:16px"><button class="btn ghost" style="flex:1" id="replay">획순 재생</button>' +
        (opts.self ? "" : '<button class="btn" style="flex:1" id="done">비교 끝</button>') + "</div>" + selfRow, {
        mount(sheet, close) {
          const wrap = sheet.querySelector("#ansStages");
          const hint = sheet.querySelector("#ansHint");
          const rep = sheet.querySelector("#replay");
          let players = [];
          function paint(alt) {
            players.forEach(p => { try { p.destroy(); } catch (e) {} });
            players = [];
            const chars = [...alt];
            const multi = chars.length > 1;
            wrap.innerHTML = (multi ? '<div class="hd__row">' : "") +
              chars.map((c, k) => '<div class="hd__grid' + (multi ? "" : "") + '" data-stage="' + k + '"></div>').join("") +
              (multi ? "</div>" : "");
            rep.disabled = false; rep.classList.remove("off");
            hint.textContent = "획순을 보며 내가 쓴 글자와 비교해 보세요";
            let missing = 0;
            chars.forEach((c, k) => {
              const h = wrap.querySelector('[data-stage="' + k + '"]');
              const p = HP.strokePlayer(h, c, { size: multi ? 104 : 168, fontSize: multi ? 74 : 104, showOutline: true, fallbackSolid: true });
              players.push(p);
              p.whenReady(ok => {
                if (!ok) {
                  missing++;
                  if (missing >= players.length) {
                    rep.disabled = true; rep.classList.add("off");
                    hint.textContent = "이 글자는 획순 자료가 없어 글자 모양으로 보여 드려요";
                  }
                }
              });
            });
          }
          paint(alts[0]);
          const chips = sheet.querySelector("#ansChips");
          if (chips) chips.addEventListener("click", e => {
            const b = e.target.closest("[data-ch]"); if (!b) return;
            chips.querySelectorAll(".chip-btn").forEach(x => x.classList.toggle("on", x === b));
            paint(b.dataset.ch);
          });
          rep.addEventListener("click", () => {
            const okPlayers = players.filter(p => p.ok);
            if (!okPlayers.length) { HP.toast("이 글자는 획순 자료가 없어 재생할 수 없어요"); return; }
            okPlayers.forEach((p, k) => setTimeout(() => p.play(), k * 950));
          });
          if (opts.self) {
            sheet.addEventListener("click", e => {
              const b = e.target.closest("[data-self]"); if (!b) return;
              close();
              cb && cb(b.dataset.self === "1");
            });
          } else {
            const done = sheet.querySelector("#done");
            if (done) done.addEventListener("click", () => { close(); cb && cb(); });
          }
        }
      });
    }

    // 쓰기 문항 자가채점: 다 썼어요 / 정답 보기 → 모범 한자 + 맞았어요·틀렸어요 → 다음 문제
    function selfGrade(q) {
      if (answers[i]) return;
      answers[i] = { graded: false, revealed: true };
      showAnswerSheet(q, ok => {
        const isOk = ok === true;
        answers[i] = { graded: true, correct: isOk, revealed: true, self: true };
        if (!isOk) recordWrong(q, "직접 씀");
        render();
        setTimeout(() => { const b = root.querySelector("#btnNext"); if (b) ensureVisible(b); }, 60);
      }, { self: true });
    }

    function recordWrong(q, mine) {
      const key = "q:" + (cfg.id || cfg.title) + ":" + (q.a || "") + ":" + (q.prompt || "").slice(0, 24);
      HP.state.wrong[key] = { kind: "q", t: Date.now(), q: (q.prompt || "").replace(/<[^>]+>/g, " ").slice(0, 90), a: q.pick && q.opts ? q.pick + " " + (q.opts.find(o => o.s === q.pick) || {}).txt : q.a, a2: q.pick && q.opts ? (q.opts.find(o => o.s === q.pick) || {}).txt : q.a, mine, qtype: TYPE_LABEL[q.t], src: cfg.title, c: q.char };
      if (q.char) HP.state.wrong["c:" + q.char] = { kind: "char", t: Date.now(), c: q.char };
      HP.save();
    }

    function finish() {
      if (done) return;
      if (!document.body.contains(root)) return;
      done = true;
      if (timer) clearInterval(timer);
      const scored = qs.filter((q, k) => !q.skip);
      const correct = answers.filter((a, k) => a && a.correct === true).length;
      const totalScored = scored.length;
      const pct = totalScored ? Math.round(correct / totalScored * 100) : 0;
      const pass = correct >= (cfg.pass || Math.ceil(totalScored * 0.7));
      // 유형별 집계
      const types = {};
      qs.forEach((q, k) => {
        if (q.skip) return;
        const T = TYPE_LABEL[q.t] || q.t;
        types[T] = types[T] || { c: 0, n: 0 }; types[T].n++;
        if (answers[k] && answers[k].correct) types[T].c++;
      });
      HP.state.attempts.push({
        date: HP.today(), title: cfg.title, gradeLabel: cfg.gradeLabel, correct, scored: totalScored,
        pass, pct, types: Object.entries(types).map(([t, v]) => ({ t, c: v.c, n: v.n }))
      });
      if (HP.state.attempts.length > 60) HP.state.attempts = HP.state.attempts.slice(-60);
      HP.save();
      const wrongList = qs.map((q, k) => ({ q, k, a: answers[k] })).filter(x => x.a && x.a.correct === false);
      root.innerHTML = header() +
        '<div class="qbar" style="margin-top:-10px"><i style="width:100%"></i></div>' +
        '<div class="result"><div class="score">' + correct + '<small> / ' + totalScored + "</small></div>" +
        '<div class="verdict ' + (pass ? "pass" : "fail") + '">' + (pass ? "합격 기준 통과" : "합격 기준 미달") + "</div>" +
        '<div class="tiny muted" style="margin-top:8px">' + E(cfg.source || "") + (cfg.total && cfg.total !== totalScored ? " · 채점 " + totalScored + "문항(그림문항 제외)" : "") + "</div></div>" +
        '<div class="result-grid"><div><b>' + pct + '%</b><span>정답률</span></div><div><b>' + (cfg.pass || "-") + '</b><span>합격 문항</span></div><div><b>' + wrongList.length + '</b><span>틀린 문항</span></div></div>' +
        '<div class="row" style="margin-top:16px;gap:8px"><button class="btn ghost" style="flex:1" id="again">다시 풀기</button><button class="btn" style="flex:1" id="out">나가기</button></div>' +
        (wrongList.length ? '<div class="sec-head" style="margin-top:22px"><i></i><h2>틀린 문항</h2></div><div class="card">' +
          wrongList.map(x => '<div class="review-item"><span class="mark no">✕</span><div class="body"><div class="qn">' + (x.k + 1) + "번 · " + (TYPE_LABEL[x.q.t] || "") + '</div><div class="q">' + x.q.prompt + '</div><div class="a">정답 <b>' + E(x.q.pick && x.q.opts ? (x.q.opts.find(o => o.s === x.q.pick) || {}).txt : x.q.a) + "</b>" + (x.a.text ? " · 내 답 " + E(x.a.text) : "") + "</div></div></div>").join("") + "</div>" : "") +
        '<div class="sec-head" style="margin-top:22px"><i></i><h2>문항 다시 보기</h2></div><div class="card">' +
        qs.map((q, k) => {
          const a = answers[k];
          const mark = q.skip ? '<span class="mark skip">–</span>' : a && a.correct ? '<span class="mark ok">✓</span>' : '<span class="mark no">✕</span>';
          return '<div class="review-item">' + mark + '<div class="body"><div class="qn">' + (k + 1) + "번 · " + (TYPE_LABEL[q.t] || "") + '</div><div class="q">' + q.prompt + '</div><div class="a">정답 <b>' + E(q.pick && q.opts ? (q.opts.find(o => o.s === q.pick) || {}).txt : q.a || "—") + "</b>" + (a && a.text ? " · 내 답 " + E(a.text) : "") + "</div></div></div>";
        }).join("") + "</div>" +
        '<div style="height:24px"></div>';
      root.querySelector("#again").addEventListener("click", () => {
        i = 0; answers = new Array(n).fill(null); done = false; left = (cfg.minutes || 0) * 60;
        startTimer(); render();
      });
      root.querySelector("#out").addEventListener("click", () => HP.go(cfg.mode === "real" ? "exam-real" : cfg.mode === "quiz" ? "quiz" : "exam"));
    }

    function startTimer() {
      if (timer) clearInterval(timer);
      if (!cfg.minutes) return;
      timer = setInterval(() => {
        left--;
        const t = root.querySelector("#timer");
        if (t) { t.textContent = HP.fmtTime(left); t.classList.toggle("warn", left <= 60); }
        if (left <= 0) { clearInterval(timer); HP.toast("시험 시간이 끝났습니다"); finish(); }
      }, 1000);
      HP._cleanups = HP._cleanups || []; HP._cleanups.push(() => { if (timer) clearInterval(timer); });
    }

    startTimer();
    render();
  }

  // ── 유형별 집중 퀴즈 ────────────────
  const QUIZ_TYPES = [
    ["reading", "독음", "한자어를 읽는 소리"],
    ["hunum", "훈음", "한자의 뜻과 음"],
    ["hunumMC", "훈음 고르기", "보기에서 훈음 찾기"],
    ["wordMC", "한자어 찾기", "뜻에 맞는 한자어"],
    ["antonym", "반의어·상대어", "반대 뜻 한자"],
    ["synonym", "유의어", "비슷한 뜻 한자"],
    ["homophone", "동음이의어", "같은 소리 다른 한자"],
    ["definition", "뜻풀이", "뜻을 보고 한자어"],
    ["idiom", "성어 완성", "사자성어 빈칸"],
    ["yakja", "약자", "획 줄인 한자"],
    ["radical", "부수", "한자의 부수"],
    ["strokes", "획수", "한자의 총획"],
    ["writeword", "한자 쓰기", "뜻을 보고 직접 쓰기"]
  ];

  HP.routes.quiz = {
    title: "유형별 집중 퀴즈",
    render() {
      const g = HP.grade();
      const cx = scopeData();
      const IC = { reading: ["i-sound", ""], hunum: ["i-book", "green"], hunumMC: ["i-search", "blue"], wordMC: ["i-list", "gold"],
        antonym: ["i-chart", ""], synonym: ["i-card", "green"], homophone: ["i-sound", "blue"], definition: ["i-book", "gold"],
        idiom: ["i-book", ""], yakja: ["i-write", "green"], radical: ["i-search", ""], strokes: ["i-chart", "blue"], writeword: ["i-pen", "gold"] };
      const avail = QUIZ_TYPES.map(([id, label, sub]) => {
        const q = G[id] ? G[id](cx) : null;
        return { id, label, sub, ok: !!q, ic: IC[id] || ["i-pen", ""] };
      });
      return '<div class="page-head"><h1>유형별 집중 퀴즈</h1><p>' + HP.org().name + " " + g.label + " · " + (HP.settings().quizCount || 20) + "문항씩 바로 채점</p></div>" +
        '<div class="menu">' + avail.map(t =>
          t.ok
            ? '<button class="menu-item" data-quiz="' + t.id + '"><span class="menu-item__icon ' + t.ic[1] + '"><svg><use href="#' + t.ic[0] + '"/></svg></span>' +
              '<span class="menu-item__body"><span class="menu-item__title">' + t.label + '</span><span class="menu-item__sub">' + t.sub + '</span></span>' +
              '<span class="menu-item__chev"><svg><use href="#i-chev"/></svg></span></button>'
            : '<div class="menu-item" style="opacity:.45"><span class="menu-item__icon blue"><svg><use href="#' + t.ic[0] + '"/></svg></span><span class="menu-item__body"><span class="menu-item__title">' + t.label + '</span><span class="menu-item__sub">이 급수 범위에 자료가 부족합니다</span></span></div>'
        ).join("") + "</div>";
    },
    mount(r, view) {
      view.addEventListener("click", e => {
        const b = e.target.closest("[data-quiz]");
        if (b) HP.go("run?quiz=" + b.dataset.quiz);
      });
    }
  };

  // ── 모의고사 시작 화면 ───────────────
  HP.routes.mock = {
    title: "실전 모의고사",
    render() {
      const g = HP.grade();
      const comp = composition();
      if (!comp) {
        return '<div class="page-head"><h1>실전 모의고사</h1><p>' + HP.org().name + " " + g.label + "</p></div>" +
          '<div class="empty"><b>이 급수는 배정한자 자료가 준비 중입니다</b>대한검정회 8급~3급, 한국어문회 전 급수를 선택해 주세요.</div>';
      }
      const sc = HP.scope();
      const labels = comp.map(([t, n]) => (TYPE_LABEL[t] || t) + " " + n).join(" · ");
      return '<div class="page-head"><h1>실전 모의고사</h1><p>' + HP.org().name + " " + g.label + " · 예상문제</p></div>" +
        '<div class="card"><div class="spread"><div><div class="tiny muted">문항 수</div><div style="font-family:var(--serif);font-size:30px;font-weight:800">' + g.total + '</div></div>' +
        '<div style="text-align:center"><div class="tiny muted">제한 시간</div><div style="font-family:var(--serif);font-size:30px;font-weight:800">' + g.minutes + '<small style="font-size:13px">분</small></div></div>' +
        '<div style="text-align:right"><div class="tiny muted">합격 기준</div><div style="font-family:var(--serif);font-size:30px;font-weight:800">' + g.pass + '<small style="font-size:13px">문항</small></div></div></div>' +
        '<div class="hr"></div><div class="tiny muted">출제 비중: ' + labels + "</div>" +
        '<div class="tiny muted" style="margin-top:6px">배정한자 ' + sc.chars.length.toLocaleString() + "자에서 실제 시험 형식으로 새로 출제합니다.</div></div>" +
        '<div class="card"><div class="tiny muted" style="line-height:1.7">이 모의고사는 <b>예상문제</b>입니다. 실제 기출문제가 아닙니다. 실제 기출은 [실력확인 → 실제 기출문제]에서 풀 수 있습니다.</div></div>' +
        '<button class="btn block" id="startM" style="margin-top:16px">모의고사 시작</button>' +
        '<div style="height:20px"></div>';
    },
    mount(r, view) {
      const b = view.querySelector("#startM");
      if (b) b.addEventListener("click", () => HP.go("run?mock=1"));
    }
  };

  // ── 쓰기 시험 시작 ───────────────────
  HP.routes["write-exam"] = {
    title: "쓰기 시험",
    render() {
      const g = HP.grade();
      const ws = HP.writeScope();
      if (!ws.length && HP.state.org === "aw") {
        return '<div class="page-head"><h1>쓰기 시험</h1><p>' + g.label + "</p></div>" +
          '<div class="empty"><b>' + g.label + "은 쓰기 문제가 없습니다</b>한국어문회 8급·7급Ⅱ·7급은 읽기만 출제됩니다.<br>6급Ⅱ부터 쓰기 범위가 생깁니다.</div>" +
          '<a class="btn block" href="#/mock">모의고사 풀기</a>';
      }
      return '<div class="page-head"><h1>쓰기 시험</h1><p>' + HP.org().name + " " + g.label + " · 백지에 직접 쓰기</p></div>" +
        '<div class="card"><div class="spread"><div><div class="tiny muted">출제 범위</div><div style="font-weight:800;font-size:16px">' + ws.length.toLocaleString() + "자</div></div>" +
        '<div style="text-align:right"><div class="tiny muted">합격 기준</div><div style="font-weight:800">70%</div></div></div>' +
        '<div class="hr"></div><div class="tiny muted">' + (HP.WRITE_NOTE[g.id] || (HP.state.org === "aw" ? g.label + " 쓰기 문제는 " + ws.length.toLocaleString() + "자 범위에서만 출제됩니다." : "검정회는 배정한자 전체가 출제 범위입니다.")) + "</div></div>" +
        '<div class="card"><div class="tiny muted" style="margin-bottom:8px">문항 수</div><div class="seg" id="nseg"><button data-n="10">10</button><button class="on" data-n="20">20</button><button data-n="30">30</button><button data-n="50">50</button></div></div>' +
        '<button class="btn block green" id="startW" style="margin-top:16px">쓰기 시험 시작</button>';
    },
    mount(r, view) {
      let n = 20;
      view.querySelector("#nseg").addEventListener("click", e => {
        const b = e.target.closest("[data-n]"); if (!b) return;
        n = parseInt(b.dataset.n, 10);
        view.querySelectorAll("#nseg button").forEach(x => x.classList.toggle("on", x === b));
      });
      view.querySelector("#startW").addEventListener("click", () => HP.go("run?write=1&n=" + n));
    }
  };
})();
