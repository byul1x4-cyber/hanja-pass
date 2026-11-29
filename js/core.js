/* 한자패스 core — 상태·데이터·라우터 */
(function () {
  "use strict";
  const HP = (window.HP = window.HP || {});
  const KEY = "hanjaPass.v1";
  HP.BUILD = "20261129i";

  HP.ORG = {
    aw: { id: "aw", name: "한국어문회", exam: "전국한자능력검정시험", cls: "", data: "data/aw.json" },
    gj: { id: "gj", name: "대한검정회", exam: "한자급수자격검정", cls: "gj", data: "data/gj.json" }
  };

  // 급수별 '쓰기 출제 범위'가 어디까지인지(읽기 누적 급수 인덱스, -1이면 쓰기 없음)
  HP.WRITE_LVL = { "8": -1, "7II": -1, "7": -1, "6II": 0, "6": 2, "5II": 3, "5": 4, "4II": 5, "4": 6, "3II": 7, "3": 8, "2": 10, "1": 11, "TII": 11, "T": 12 };
  HP.WRITE_NOTE = {
    "1": "1급 쓰기 범위는 2급 2,355자에서 인명·지명용 350자를 뺀 2,005자입니다. 앱의 연습 범위는 2급 배정한자 전체(2,355자)를 보여 줍니다.",
    "TII": "특급Ⅱ 읽기 배정한자는 한국어문회 발표 4,918자(중복 268자 포함)이고, 배정한자 자료 파일 기준으로는 4,650자입니다. 앱의 목록은 파일 기준 4,650자입니다."
  };

  // ── 상태 ─────────────────────────────
  const defaults = () => ({
    org: "aw", gid: "5",
    known: {}, confused: {}, unknown: {}, marks: {}, wrong: {}, attempts: [], flashSeen: {},
    seenToday: "", todayDone: 0, created: Date.now(),
    settings: { font: "serif", quizCount: 20, flashFront: 3, flashBack: 2, speak: true }
  });
  HP.state = null;
  function loadState() {
    try {
      const raw = localStorage.getItem(KEY);
      HP.state = raw ? Object.assign(defaults(), JSON.parse(raw)) : defaults();
    } catch (e) { HP.state = defaults(); }
  }
  HP.save = function () {
    try { localStorage.setItem(KEY, JSON.stringify(HP.state)); } catch (e) {}
  };
  HP.resetState = function () { HP.state = defaults(); HP.save(); };

  // 카드 상태: known(아는) / confused(헷갈리는) / unknown(모르는) / unseen(아직 안 본)
  HP.SETTINGS_DEFAULT = { font: "serif", quizCount: 20, flashFront: 3, flashBack: 2, speak: true };
  HP.settings = function () {
    const s = HP.state;
    if (!s.settings || typeof s.settings !== "object") s.settings = {};
    Object.keys(HP.SETTINGS_DEFAULT).forEach(k => {
      if (s.settings[k] === undefined || s.settings[k] === null) s.settings[k] = HP.SETTINGS_DEFAULT[k];
    });
    return s.settings;
  };
  HP.applyFont = function () {
    if (!HP.state) return;
    const st = HP.settings();
    document.documentElement.classList.toggle("hanja-sans", st.font === "sans");
  };
  HP.charState = function (ch) {
    const s = HP.state;
    if (!s.confused) s.confused = {};
    if (s.known[ch]) return "known";
    if (s.confused[ch]) return "confused";
    if (s.unknown[ch]) return "unknown";
    return "unseen";
  };
  HP.setCharState = function (ch, st) {
    const s = HP.state;
    if (!s.confused) s.confused = {};
    delete s.known[ch]; delete s.confused[ch]; delete s.unknown[ch];
    if (st === "known") s.known[ch] = 1;
    else if (st === "confused") s.confused[ch] = 1;
    else if (st === "unknown") s.unknown[ch] = 1;
    if (!s.flashSeen) s.flashSeen = {};
    s.flashSeen[ch] = 1;
    HP.save();
  };
  HP.countStates = function (chars) {
    const out = { known: 0, confused: 0, unknown: 0, unseen: 0 };
    chars.forEach(c => { out[HP.charState(c.c)]++; });
    return out;
  };
  HP.stateList = function (chars, states) {
    const set = new Set(states);
    return chars.filter(c => set.has(HP.charState(c.c)));
  };

  // ── 데이터 ───────────────────────────
  HP.data = { aw: null, gj: null, words: [], wordByHanja: new Map(), wordByHangul: new Map(), exams: [] };
  HP.ready = false;

  function fetchJSON(url) {
    const u = url + (url.indexOf("?") >= 0 ? "&" : "?") + "v=" + HP.BUILD;
    return fetch(u).then(r => {
      if (!r.ok) throw new Error(url + " " + r.status);
      return r.json();
    });
  }

  HP.loadData = async function () {
    const [aw, gj, words, exams, pairs, idioms, yakja] = await Promise.all([
      fetchJSON("data/aw.json"), fetchJSON("data/gj.json"),
      fetchJSON("data/words.json"), fetchJSON("data/exams/index.json").catch(() => []),
      fetchJSON("data/pairs.json").catch(() => ({ antonyms: [], synonyms: [] })),
      fetchJSON("data/idioms.json").catch(() => []),
      fetchJSON("data/yakja.json").catch(() => ({}))
    ]);
    aw.chars = aw.chars.map(a => ({ c: a[0], l: a[1], h: a[2], e: a[3], r: a[4], s: a[5], alt: a[6] || [] }));
    gj.chars = gj.chars.map(a => ({ c: a[0], l: a[1], h: a[2], e: a[3], r: a[4], s: a[5], alt: a[6] || [] }));
    aw.cls = ""; gj.cls = "gj";
    aw.byChar = new Map(aw.chars.map(x => [x.c, x]));
    gj.byChar = new Map(gj.chars.map(x => [x.c, x]));
    HP.data.aw = aw; HP.data.gj = gj;
    HP.data.words = words.map(w => ({ hangul: w[0], hanja: w[1], def: w[2], len: w[1].length }));
    HP.data.charWords = new Map();
    HP.data.words.forEach(w => {
      if (!HP.data.wordByHanja.has(w.hanja)) HP.data.wordByHanja.set(w.hanja, []);
      HP.data.wordByHanja.get(w.hanja).push(w);
      if (!HP.data.wordByHangul.has(w.hangul)) HP.data.wordByHangul.set(w.hangul, []);
      HP.data.wordByHangul.get(w.hangul).push(w);
      for (const ch of w.hanja) {
        if (!HP.data.charWords.has(ch)) HP.data.charWords.set(ch, []);
        const arr = HP.data.charWords.get(ch);
        if (arr.length < 8 && !arr.some(x => x.hanja === w.hanja)) arr.push(w);
      }
    });
    HP.data.exams = exams;
    HP.data.pairs = pairs;
    HP.data.idioms = idioms;
    HP.data.yakja = yakja;
    HP.ready = true;
  };

  HP.org = () => HP.data[HP.state.org];
  HP.grades = () => HP.org().grades;
  HP.grade = function (id) {
    const g = HP.grades().find(x => x[0] === (id || HP.state.gid));
    return g ? parseGrade(g, HP.state.org) : null;
  };
  function parseGrade(g, org) {
    if (org === "aw") return { id: g[0], label: g[1], read: g[2], write: g[3], newChars: g[4], total: g[5], pass: g[6], minutes: g[7], org };
    return { id: g[0], label: g[1], read: g[2], newChars: g[3], total: g[4], pass: g[5], minutes: g[6], write: g[2], org };
  }
  HP.parseGrade = parseGrade;

  HP.gradeIndex = function () {
    const g = HP.grade();
    return HP.grades().findIndex(x => x[0] === g.id);
  };

  // 급수 범위 한자(읽기)
  HP.scope = function (gid) {
    const org = HP.org();
    const g = HP.grade(gid);
    const idx = HP.grades().findIndex(x => x[0] === g.id);
    const chars = org.chars.filter(c => c.l <= idx);
    return { org, grade: g, idx, chars };
  };
  // 쓰기 출제 범위 한자
  HP.writeScope = function (gid) {
    const org = HP.org();
    const g = HP.grade(gid);
    const idx = HP.grades().findIndex(x => x[0] === g.id);
    const wl = HP.state.org === "aw" ? HP.WRITE_LVL[g.id] : idx;
    if (wl < 0) return [];
    return org.chars.filter(c => c.l <= wl);
  };
  // 신출 한자
  HP.newChars = function (gid) {
    const org = HP.org();
    const g = HP.grade(gid);
    const idx = HP.grades().findIndex(x => x[0] === g.id);
    return org.chars.filter(c => c.l === idx);
  };
  HP.hasGradeData = function (gid) {
    const org = HP.org();
    const idx = HP.grades().findIndex(x => x[0] === (gid || HP.state.gid));
    return org.chars.some(c => c.l <= idx) || idx === 0;
  };

  // 범위 안 단어
  HP.wordsIn = function (charSet, minLen, maxLen) {
    minLen = minLen || 2; maxLen = maxLen || 4;
    return HP.data.words.filter(w => w.len >= minLen && w.len <= maxLen &&
      [...w.hanja].every(ch => charSet.has(ch)));
  };

  HP.wordsForChar = function (ch) {
    return (HP.data.charWords.get(ch) || []).slice(0, 8);
  };

  // ── 유틸 ─────────────────────────────
  HP.esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  HP.shuffle = function (a) {
    const r = a.slice();
    for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
    return r;
  };
  HP.pick = a => a[Math.floor(Math.random() * a.length)];
  HP.sample = function (a, n) { return HP.shuffle(a).slice(0, n); };
  HP.uniq = a => [...new Set(a)];
  HP.norm = s => String(s || "").replace(/\s+/g, "").replace(/[ᆞ·ㆍ]/g, "").trim();
  HP.toast = function (msg, ms) {
    const root = document.getElementById("toastRoot");
    const el = document.createElement("div");
    el.className = "toast"; el.textContent = msg;
    root.appendChild(el);
    setTimeout(() => { el.style.opacity = "0"; el.style.transition = "opacity .3s"; setTimeout(() => el.remove(), 320); }, ms || 1800);
  };
  HP.fmtTime = function (sec) {
    sec = Math.max(0, Math.round(sec));
    const m = Math.floor(sec / 60), s = sec % 60;
    return m + ":" + String(s).padStart(2, "0");
  };
  HP.today = function () {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  };
  HP.touchToday = function () {
    const t = HP.today();
    if (HP.state.seenToday !== t) { HP.state.seenToday = t; HP.state.todayDone = 0; HP.save(); }
  };

  // ── 시트 ─────────────────────────────
  HP.sheet = function (html, opts) {
    opts = opts || {};
    const root = document.getElementById("sheetRoot");
    const back = document.createElement("div");
    back.className = "sheet-backdrop";
    const sheet = document.createElement("div");
    sheet.className = "sheet";
    sheet.innerHTML = '<div class="sheet__handle"></div><button class="x" aria-label="닫기"><svg><use href="#i-close"/></svg></button>' + html;
    root.appendChild(back); root.appendChild(sheet);
    requestAnimationFrame(() => { back.classList.add("on"); sheet.classList.add("on"); });
    const close = () => {
      back.classList.remove("on"); sheet.classList.remove("on");
      sheet.style.transform = "";
      setTimeout(() => { back.remove(); sheet.remove(); }, 260);
      if (opts.onClose) opts.onClose();
    };
    back.addEventListener("click", close);
    sheet.querySelector(".x").addEventListener("click", close);
    if (opts.draggable !== false) bindDragDown(sheet, back, close);
    if (opts.mount) opts.mount(sheet, close);
    return close;
  };

  // 아래로 당겨서 시트 닫기 (스크롤이 맨 위일 때만)
  function bindDragDown(sheet, back, close) {
    let startY = 0, dy = 0, active = false, armed = false;
    const reset = () => {
      sheet.style.transition = "";
      sheet.style.transform = "";
      back.style.opacity = "";
    };
    const begin = (y, target) => {
      if (target && target.closest && target.closest("input,textarea,select,canvas,.pad-canvas,.no-drag")) return false;
      if (sheet.scrollTop > 0) return false;
      startY = y; dy = 0; active = true; armed = false;
      return true;
    };
    const move = y => {
      if (!active) return false;
      dy = y - startY;
      if (!armed) {
        if (dy < 8) return false;
        if (sheet.scrollTop > 0) { active = false; reset(); return false; }
        armed = true;
        sheet.style.transition = "none";
      }
      if (dy < 0) dy = 0;
      sheet.style.transform = "translateY(" + dy + "px)";
      back.style.opacity = String(Math.max(0, 1 - dy / 360));
      return true;
    };
    const end = () => {
      if (!active) return;
      active = false;
      if (armed && dy > 92) { close(); return; }
      armed = false;
      reset();
    };

    sheet.addEventListener("touchstart", e => {
      if (e.touches.length !== 1) return;
      begin(e.touches[0].clientY, e.target);
    }, { passive: true });
    sheet.addEventListener("touchmove", e => {
      if (!active) return;
      if (move(e.touches[0].clientY) && e.cancelable) e.preventDefault();
    }, { passive: false });
    sheet.addEventListener("touchend", end);
    sheet.addEventListener("touchcancel", end);

    // 데스크톱 마우스(터치 기기는 위 touch 처리)
    sheet.addEventListener("pointerdown", e => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      if (!begin(e.clientY, e.target)) return;
      try { sheet.setPointerCapture(e.pointerId); } catch (err) {}
    });
    sheet.addEventListener("pointermove", e => {
      if (e.pointerType !== "mouse" || !active) return;
      move(e.clientY);
    });
    sheet.addEventListener("pointerup", e => {
      if (e.pointerType !== "mouse") return;
      end();
    });
  }

  // 가운데 팝업(학습할 한자 선택 등)
  HP.dialog = function (html, opts) {
    opts = opts || {};
    const root = document.getElementById("sheetRoot");
    const back = document.createElement("div");
    back.className = "dlg-backdrop";
    const box = document.createElement("div");
    box.className = "dlg";
    box.innerHTML = html;
    back.appendChild(box);
    root.appendChild(back);
    requestAnimationFrame(() => back.classList.add("on"));
    let closed = false;
    const close = (silent) => {
      if (closed) return;
      closed = true;
      back.classList.remove("on");
      setTimeout(() => back.remove(), 220);
      if (!silent && opts.onClose) opts.onClose();
    };
    if (opts.backdropClose !== false) back.addEventListener("click", e => { if (e.target === back) close(); });
    if (opts.mount) opts.mount(box, close);
    return close;
  };

  // ── 손가락 제스처: 왼쪽 가장자리에서 오른쪽으로 밀면 뒤로 ──
  // 집중 학습·시험 세션에서는 절대 뒤로/닫기 제스처가 동작하지 않는다(그만하기 버튼으로만 종료).
  HP.GESTURE_LOCK = ["flash", "write", "run", "mock", "write-exam", "quiz", "lesson"];
  HP.gestureLocked = function () {
    return !!(HP.route && HP.GESTURE_LOCK.indexOf(HP.route.name) >= 0);
  };
  function bindEdgeBack() {
    let sx = 0, sy = 0, dx = 0, tracking = false, engaged = false;
    const app = document.getElementById("app");
    const ROOT = ["home", "seodang", "settings", "learn", "exam", "records"];
    const blocked = t => !!(t && t.closest && t.closest("canvas,.pad-canvas,.no-swipe,.qcard,input,textarea,.hgrid"));
    const start = (x, y, target) => {
      if (!HP.route || ROOT.includes(HP.route.name)) return;
      if (HP.gestureLocked()) return;
      if (x > 30) return;
      if (blocked(target)) return;
      if (document.querySelector(".sheet.on,.dlg-backdrop.on")) return;
      sx = x; sy = y; dx = 0; tracking = true; engaged = false;
    };
    const move = (x, y) => {
      if (!tracking) return false;
      dx = x - sx;
      const dyy = Math.abs(y - sy);
      if (!engaged) {
        if (dx < 10 || dx < dyy * 1.25) { if (dx < -10) tracking = false; return false; }
        engaged = true;
        app.style.transition = "none";
      }
      app.style.transform = "translateX(" + Math.min(dx, 220) + "px)";
      app.style.opacity = String(Math.min(1, 0.55 + dx / 500));
      return true;
    };
    const end = () => {
      if (!tracking) return;
      tracking = false;
      const go = engaged && dx > 84;
      engaged = false;
      app.style.transition = "transform .18s ease, opacity .18s ease";
      app.style.transform = "";
      app.style.opacity = "";
      setTimeout(() => { app.style.transition = ""; }, 220);
      if (go) HP.back();
    };

    document.addEventListener("touchstart", e => {
      if (e.touches.length !== 1) return;
      start(e.touches[0].clientX, e.touches[0].clientY, e.target);
    }, { passive: true });
    document.addEventListener("touchmove", e => {
      if (!tracking || e.touches.length !== 1) return;
      if (move(e.touches[0].clientX, e.touches[0].clientY) && e.cancelable) e.preventDefault();
    }, { passive: false });
    document.addEventListener("touchend", end);
    document.addEventListener("touchcancel", end);

    document.addEventListener("pointerdown", e => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      start(e.clientX, e.clientY, e.target);
    });
    document.addEventListener("pointermove", e => {
      if (e.pointerType !== "mouse" || !tracking) return;
      move(e.clientX, e.clientY);
    });
    document.addEventListener("pointerup", e => {
      if (e.pointerType !== "mouse") return;
      end();
    });
  }

  // ── 라우터 ───────────────────────────
  HP.routes = {};
  HP.route = { name: "home", params: {} };
  HP.parseHash = function () {
    const h = location.hash.replace(/^#\/?/, "");
    const [path, qs] = h.split("?");
    const parts = path.split("/").filter(Boolean);
    const params = {};
    new URLSearchParams(qs || "").forEach((v, k) => (params[k] = v));
    return { name: parts[0] || "home", sub: parts[1] || "", parts, params };
  };
  HP.go = function (hash, replace) {
    if (replace) location.replace("#/" + hash); else location.hash = "#/" + hash;
  };
  HP.back = function () { history.length > 1 ? history.back() : HP.go("home"); };

  HP.render = function () {
    const r = HP.parseHash();
    // 자유학습 화면 하나로 통합: 예전 분리 화면 주소는 메인으로 보냄
    if (["learn", "exam", "records"].indexOf(r.name) >= 0) { HP.go("home", true); return; }
    // 이전 화면 정리
    if (HP._cleanups) { HP._cleanups.forEach(fn => { try { fn(); } catch (e) {} }); }
    HP._cleanups = [];
    const view = document.getElementById("view");
    view.innerHTML = "";
    const route = HP.routes[r.name] || HP.routes.home;
    HP.route = r;
    // 학습 모드 화면은 상·하단 바 없이 전체 화면
    document.body.classList.toggle("is-bare", !!route.bare);
    document.body.classList.toggle("is-focus", r.name === "run");
    // 상단바
    const title = typeof route.title === "function" ? route.title(r) : route.title || "한자패스";
    document.getElementById("topTitle").textContent = title;
    const isHome = ["home", "seodang", "settings", "learn", "exam", "records"].includes(r.name);
    document.getElementById("btnBack").classList.toggle("is-on", !isHome);
    // 하단 탭 (서당 · 자유학습 · 설정)
    const tabName = { seodang: "seodang", "course-new": "seodang", lesson: "seodang", settings: "settings" }[r.name] || "free";
    document.querySelectorAll("#tabbar a").forEach(a => a.classList.toggle("active", a.dataset.tab === tabName));
    view.scrollTop = 0;
    const out = route.render(r);
    if (typeof out === "string") view.innerHTML = out;
    if (route.mount) route.mount(r, view);
    window.scrollTo(0, 0);
  };

  HP.boot = async function () {
    loadState();
    HP.applyFont();
    const view = document.getElementById("view");
    view.innerHTML = '<div class="loading"><div class="spin"></div><div>한자 자료를 불러오는 중…</div></div>';
    try {
      await HP.loadData();
    } catch (e) {
      view.innerHTML = '<div class="empty"><b>자료를 불러오지 못했습니다</b>' + HP.esc(e.message) + "</div>";
      return;
    }
    HP.touchToday();
    window.addEventListener("hashchange", HP.render);
    document.getElementById("btnBack").addEventListener("click", HP.back);
    document.getElementById("btnSettings").addEventListener("click", () => HP.go("settings"));
    bindEdgeBack();
    if (!location.hash) HP.go("home", true);
    HP.render();
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }
  };
})();
