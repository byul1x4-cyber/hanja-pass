/* 한자패스 core — 상태·데이터·라우터 */
(function () {
  "use strict";
  const HP = (window.HP = window.HP || {});
  const KEY = "hanjaPass.v1";
  HP.BUILD = "20261129d";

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
    known: {}, unknown: {}, marks: {}, wrong: {}, attempts: [], flashSeen: {},
    seenToday: "", todayDone: 0, created: Date.now()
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
      setTimeout(() => { back.remove(); sheet.remove(); }, 260);
      if (opts.onClose) opts.onClose();
    };
    back.addEventListener("click", close);
    sheet.querySelector(".x").addEventListener("click", close);
    if (opts.mount) opts.mount(sheet, close);
    return close;
  };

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
    // 이전 화면 정리
    if (HP._cleanups) { HP._cleanups.forEach(fn => { try { fn(); } catch (e) {} }); }
    HP._cleanups = [];
    const view = document.getElementById("view");
    view.innerHTML = "";
    const route = HP.routes[r.name] || HP.routes.home;
    HP.route = r;
    // 상단바
    const title = typeof route.title === "function" ? route.title(r) : route.title || "한자패스";
    document.getElementById("topTitle").textContent = title;
    const isHome = ["home", "learn", "exam", "records"].includes(r.name);
    document.getElementById("btnBack").classList.toggle("is-on", !isHome);
    // 하단 탭
    const tabName = { home: "home", learn: "learn", list: "learn", search: "learn", flash: "learn", write: "learn", detail: "learn", exam: "exam", "exam-real": "exam", mock: "exam", quiz: "exam", "write-exam": "exam", run: "exam", records: "records", bookmarks: "records", wrong: "records", stats: "records", settings: "home" }[r.name] || "home";
    document.querySelectorAll("#tabbar a").forEach(a => a.classList.toggle("active", a.dataset.tab === tabName));
    view.scrollTop = 0;
    const out = route.render(r);
    if (typeof out === "string") view.innerHTML = out;
    if (route.mount) route.mount(r, view);
    window.scrollTo(0, 0);
  };

  HP.boot = async function () {
    loadState();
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
    if (!location.hash) HP.go("home", true);
    HP.render();
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }
  };
})();
