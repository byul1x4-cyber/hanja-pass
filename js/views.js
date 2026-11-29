/* 한자패스 화면 */
(function () {
  "use strict";
  const HP = window.HP;
  const E = HP.esc;

  const ICON = {
    list: ["i-list", ""], search: ["i-search", "blue"], card: ["i-card", "green"],
    write: ["i-write", "gold"], exam: ["i-exam", ""], mock: ["i-mock", "blue"],
    pen: ["i-write", "green"], bookmark: ["i-bookmark", "gold"], wrong: ["i-wrong", ""],
    stats: ["i-stats", "green"]
  };
  function menuItem(icon, title, sub, href, badge) {
    const ic = ICON[icon] || ICON.list;
    return '<a class="menu-item" href="' + (href.startsWith("#") ? href : "#/" + href) + '">' +
      '<span class="menu-item__icon ' + ic[1] + '"><svg><use href="#' + ic[0] + '"/></svg></span>' +
      '<span class="menu-item__body"><span class="menu-item__title">' + title + '</span><span class="menu-item__sub">' + sub + "</span></span>" +
      (badge ? '<span class="menu-item__badge">' + badge + "</span>" : "") +
      '<span class="menu-item__chev"><svg><use href="#i-chev"/></svg></span></a>';
  }
  function sec(title, inner, more) {
    const head = title ? '<div class="sec-head"><i></i><h2>' + title + '</h2><span class="line"></span>' +
      (more ? '<span class="more">' + more + "</span>" : "") + "</div>" : "";
    return '<section class="sec">' + head + inner + "</section>";
  }

  function gradeCard() {
    const g = HP.grade(), org = HP.org();
    const isGj = HP.state.org === "gj";
    const writeTxt = isGj ? "총 <b>" + g.total + "</b>문항" : (g.write ? "쓰기 <b>" + g.write.toLocaleString() + "</b>자" : "쓰기 없음");
    return '<div class="gradecard ' + org.cls + '">' +
      '<div class="gradecard__org">' + org.name + " · " + org.exam + "</div>" +
      '<div class="gradecard__row"><div class="gradecard__grade">' + g.label + "</div>" +
      '<button class="gradecard__change" id="btnGrade">변경 <svg><use href="#i-chev"/></svg></button></div>' +
      '<div class="gradecard__stats">' +
      '<span class="chip">총 <b>' + g.read.toLocaleString() + "</b>자</span>" +
      '<span class="chip write">' + writeTxt + "</span>" +
      (isGj ? "" : "") +
      '<span class="chip">신출 <b>' + g.newChars.toLocaleString() + "</b>자</span>" +
      "</div></div>";
  }

  function progressStrip() {
    const g = HP.grade();
    const sc = HP.scope();
    const known = sc.chars.filter(c => HP.state.known[c.c]).length;
    const pct = sc.chars.length ? Math.round(known / sc.chars.length * 100) : 0;
    const wrong = Object.keys(HP.state.wrong).length;
    return '<div class="progress-strip"><div class="bar"><i style="width:' + pct + '%"></i></div>' +
      "<span>진도 <b>" + pct + "%</b></span>" +
      (wrong ? '<span style="margin-left:auto">오답 <b>' + wrong + "</b></span>" : "") + "</div>";
  }

  // 급수 선택 시트
  HP.openGradePicker = function () {
    let org = HP.state.org;
    const render = () => {
      const d = HP.data[org];
      const list = d.grades.map(g => {
        const pg = HP.parseGrade(g, org);
        const on = HP.state.org === org && HP.state.gid === pg.id;
        const available = d.chars.some(c => c.l <= d.grades.findIndex(x => x[0] === pg.id)) || pg.id === d.grades[0][0];
        return '<button data-org="' + org + '" data-gid="' + pg.id + '" class="' + (on ? "on" : "") + '">' +
          '<span class="badge ' + (org === "gj" ? "gj" : "") + '">' + pg.label + "</span>" +
          '<span><span class="t">' + pg.label + "</span><span class=\"s\">총 " + Number(pg.read || 0).toLocaleString() + "자 · 신출 " + Number(pg.newChars || 0).toLocaleString() + "자" +
          (org === "aw" && pg.write ? " · 쓰기 " + Number(pg.write).toLocaleString() + "자" : "") + "</span></span>" +
          (available ? '<span class="check"><svg><use href="#i-check"/></svg></span>' : '<span class="soon">자료 준비 중</span>') +
          "</button>";
      }).join("");
      return '<div class="sheet__title">급수 선택</div><div class="sheet__sub">학습할 주관처와 급수를 선택하세요</div>' +
        '<div class="orggrid"><button data-o="aw" class="' + (org === "aw" ? "on" : "") + '">한국어문회</button>' +
        '<button data-o="gj" class="' + (org === "gj" ? "on" : "") + '">대한검정회</button></div>' +
        '<div class="gradelist">' + list + "</div>" +
        '<p class="tiny muted" style="text-align:center;margin:14px 0 0">한국어문회 15개 급수 · 대한검정회 14개 급수<br>배정한자 자료가 준비된 급수에는 체크가 표시됩니다.</p>';
    };
    HP.sheet(render(), {
      mount: (sheet, close) => {
        sheet.addEventListener("click", e => {
          const o = e.target.closest("[data-o]");
          if (o) { org = o.dataset.o; sheet.innerHTML = '<div class="sheet__handle"></div>' + '<button class="x" aria-label="닫기"><svg><use href="#i-close"/></svg></button>' + render(); return; }
          const g = e.target.closest("[data-gid]");
          if (g) {
            const d = HP.data[org];
            const idx = d.grades.findIndex(x => x[0] === g.dataset.gid);
            const ok = d.chars.some(c => c.l <= idx) || idx === 0;
            if (!ok) { HP.toast("이 급수의 배정한자 자료는 아직 준비 중입니다"); return; }
            HP.state.org = org; HP.state.gid = g.dataset.gid; HP.save();
            close(); HP.render();
            HP.toast(d.grades[idx][1] + " 선택 · " + d.name);
          }
        });
      }
    });
  };

  // ── 홈 ───────────────────────────────
  const todayChar = () => {
    const sc = HP.scope();
    if (!sc.chars.length) return null;
    const key = HP.today().replace(/-/g, "");
    let h = 0;
    for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) % 100003;
    return sc.chars[h % sc.chars.length];
  };

  HP.routes.home = {
    title: "한자패스",
    render() {
      const g = HP.grade();
      const t = todayChar();
      const words = t ? HP.wordsForChar(t.c) : [];
      const org = HP.org();
      const avail = HP.data.exams.filter(e => e.grade === g.id && e.org === HP.state.org);
      return gradeCard() +
        (t ? '<section class="sec"><div class="sec-head"><i></i><h2>오늘의 한자</h2><span class="line"></span><button class="more" id="todayNew">다른 글자</button></div>' +
          '<div class="today"><div class="today__char">' + t.c + '</div><div class="today__meta">' +
          '<div class="today__label">' + org.name + " " + g.label + " 배정</div>" +
          '<div class="today__hun">' + E(t.h) + " " + E(t.e) + "</div>" +
          '<div class="today__words">' + (words.length ? words.slice(0, 2).map(w => w.hanja + "(" + w.hangul + ")").join(" · ") : (t.r ? "부수 " + t.r + " · " + (t.s || "") + "획" : "")) + "</div>" +
          '<div class="today__btns"><button class="mini-btn primary" data-detail="' + t.c + '">자세히</button><button class="mini-btn" data-writechar="' + t.c + '">따라 쓰기</button></div>' +
          "</div></div></section>" : "") +
        sec("익히기",
          '<div class="menu">' +
          menuItem("list", "한자 목록", "전체·쓰기·신출 한자 모아보기", "list") +
          menuItem("search", "한자 검색", "한자·훈음·부수·뜻으로 찾기", "search") +
          menuItem("card", "플래시카드", "아는 글자·모르는 글자 분류", "flash") +
          menuItem("write", "쓰기 연습", "획순 애니메이션 + 따라쓰기", "write") +
          "</div>") +
        sec("실력확인",
          '<div class="menu">' +
          menuItem("exam", "실제 기출문제", avail.length ? "제" + [...new Set(avail.map(e => e.round))].slice(0, 2).map(r => r + "회").join(" · ") + " 수록" : "이 급수는 기출 수록 준비 중", "exam-real", avail.length ? avail.length + "회" : "") +
          menuItem("mock", "실전 모의고사", "실제 출제 비중으로 푸는 예상문제", "mock") +
          menuItem("list", "유형별 집중 퀴즈", "독음·훈음·반의어 등 " + (HP.settings().quizCount || 20) + "문항씩", "quiz") +
          menuItem("pen", "쓰기 시험", "훈음만 보고 백지에 직접 쓰기", "write-exam") +
          "</div>") +
        sec("돌아보기",
          '<div class="menu">' +
          menuItem("bookmark", "북마크 모아보기", "급수 상관없이 모아 보기", "bookmarks", Object.keys(HP.state.marks).length || "") +
          menuItem("wrong", "오답노트", "틀린 글자·문제 다시 복습", "wrong", Object.keys(HP.state.wrong).length || "") +
          menuItem("stats", "학습 통계", "진도율·정답률·취약 유형", "stats") +
          "</div>") +
        '<p class="tiny muted" style="text-align:center;margin:26px 0 6px;line-height:1.7">배정한자 자료: 한국어문회 공개 급수배정(5,978자) · 대한검정회 공개 선정한자(1,000자)<br>' +
        (HP.state.org === "gj" ? "기출문제: 대한검정회 공개 기출 제106회(6급) · 저작권은 대한검정회에 있습니다" : "기출문제: 한국어문회 공개 기출 제113·114회 · 저작권은 한국어문회에 있습니다") + "</p>";
    },
    mount(r, view) {
      view.querySelector("#btnGrade").addEventListener("click", HP.openGradePicker);
      view.querySelectorAll("[data-detail]").forEach(b => b.addEventListener("click", () => HP.openDetail(b.dataset.detail)));
      view.querySelectorAll("[data-writechar]").forEach(b => b.addEventListener("click", () => HP.go("write?c=" + b.dataset.writechar)));
      const nb = view.querySelector("#todayNew");
      if (nb) nb.addEventListener("click", () => {
        const sc = HP.scope(); const c = HP.pick(sc.chars); HP.openDetail(c.c);
      });
    }
  };

  // ── 익히기 허브 ──────────────────────
  HP.routes.learn = {
    title: "익히기",
    render() {
      const g = HP.grade(), sc = HP.scope();
      const known = sc.chars.filter(c => HP.state.known[c.c]).length;
      const wscope = HP.writeScope();
      return '<div class="page-head"><h1>익히기</h1><p>' + HP.org().name + " " + g.label + " · 읽기 " + g.read.toLocaleString() + "자" +
        (g.write ? " · 쓰기 " + g.write.toLocaleString() + "자" : "") + "</p></div>" +
        '<div class="card"><div class="spread"><div><div class="tiny muted">외운 글자</div><div style="font-family:var(--serif);font-size:26px;font-weight:800">' + known.toLocaleString() + " <small style=\"font-size:13px;color:var(--ink-3)\">/ " + sc.chars.length.toLocaleString() + "</small></div></div>" +
        '<div style="text-align:right"><div class="tiny muted">쓰기 범위</div><div style="font-weight:800">' + (wscope.length ? wscope.length.toLocaleString() + "자" : "해당 없음") + "</div></div></div>" +
        '<div class="hr"></div><div class="tiny muted">' + (HP.state.org === "aw" ?
          (g.write ? g.label + " 쓰기 문제는 " + wscope.length.toLocaleString() + "자 범위에서만 출제됩니다." : "8급·7급Ⅱ·7급은 쓰기 문제가 출제되지 않습니다.")
          : "대한검정회는 급수 배정한자 전체가 출제 범위입니다.") + "</div></div>" +
        sec("", '<div class="menu">' +
          menuItem("list", "한자 목록", "전체(읽기) · 쓰기 범위 · 신출 필터", "list") +
          menuItem("search", "한자 검색", "한자·훈음·부수·뜻 검색", "search") +
          menuItem("card", "플래시카드", "모르는 글자만 반복 암기", "flash") +
          menuItem("write", "쓰기 연습", "획순 보기 + 손글씨 따라쓰기", "write") +
          "</div>");
    }
  };

  // ── 한자 목록 ────────────────────────
  HP.routes.list = {
    title: "한자 목록",
    render(r) {
      const filter = r.params.f || "all";
      return '<div class="page-head"><h1>한자 목록</h1><p id="listCount"></p></div>' +
        '<div class="chiprow" id="filters">' +
        '<button class="pill ' + (filter === "all" ? "on" : "") + '" data-f="all">전체(읽기)</button>' +
        '<button class="pill ' + (filter === "write" ? "on" : "") + '" data-f="write">쓰기 출제 범위</button>' +
        '<button class="pill ' + (filter === "new" ? "on" : "") + '" data-f="new">이번 급수 신출</button>' +
        '<button class="pill ' + (filter === "known" ? "on" : "") + '" data-f="known">외운 글자</button>' +
        '<button class="pill ' + (filter === "wrong" ? "on" : "") + '" data-f="wrong">틀린 글자</button>' +
        "</div>" +
        '<div class="searchbar" style="margin-bottom:10px"><svg><use href="#i-search"/></svg><input id="q" placeholder="한자·훈·음으로 바로 찾기" inputmode="search"></div>' +
        '<div class="list-tools">' +
        '<label class="list-tools__sel"><span>표시</span><select id="dispSel">' +
        '<option value="hunum">훈음</option><option value="eum">음만</option><option value="garim">가림</option>' +
        '</select></label>' +
        '<label class="list-tools__sel"><span>정렬</span><select id="sortSel">' +
        '<option value="ganada">가나다순</option><option value="stroke">획순</option>' +
        '<option value="hi">학습도 높은순</option><option value="lo">학습도 낮은순</option>' +
        '</select></label>' +
        '</div>' +
        '<div class="hgrid" id="grid"></div>' +
        '<div style="height:20px"></div>';
    },
    mount(r, view) {
      let filter = r.params.f || "all";
      const grid = view.querySelector("#grid"), count = view.querySelector("#listCount");
      let list = [], shown = 0;
      const prefs = HP.state.listPrefs = HP.state.listPrefs || { sort: "ganada", disp: "hunum" };
      let disp = prefs.disp || "hunum";
      if (disp === "hanja") disp = "garim";          // 예전 값 호환
      if (disp === "tteut") disp = "hunum";
      const RANK_HI = { known: 0, confused: 1, unseen: 2, unknown: 3 };
      const sortList = arr => {
        const a = arr.slice();
        if (prefs.sort === "stroke") a.sort((x, y) => (x.s || 0) - (y.s || 0) || String(x.e).localeCompare(String(y.e), "ko"));
        else if (prefs.sort === "hi") a.sort((x, y) => RANK_HI[HP.charState(x.c)] - RANK_HI[HP.charState(y.c)]);
        else if (prefs.sort === "lo") a.sort((x, y) => RANK_HI[HP.charState(y.c)] - RANK_HI[HP.charState(x.c)]);
        else a.sort((x, y) => String(x.e).localeCompare(String(y.e), "ko") || String(x.h).localeCompare(String(y.h), "ko"));
        return a;
      };
      const PAGE = 1000;
      const moreBtnHTML = () => shown < list.length
        ? '<button class="btn ghost block" id="moreBtn" style="grid-column:1/-1;margin-top:10px">더 보기 (남은 ' + (list.length - shown).toLocaleString() + "자)</button>"
        : "";
      const paintList = () => {
        const slice = list.slice(shown, shown + PAGE);
        grid.insertAdjacentHTML("beforeend", slice.map(cell).join(""));
        shown += slice.length;
        grid.insertAdjacentHTML("beforeend", moreBtnHTML());
      };
      const renderList = () => {
        const sc = HP.scope();
        const w = new Set(HP.writeScope().map(c => c.c));
        if (filter === "write") list = sc.chars.filter(c => w.has(c.c));
        else if (filter === "new") list = HP.newChars();
        else if (filter === "known") list = sc.chars.filter(c => HP.state.known[c.c]);
        else if (filter === "wrong") list = sc.chars.filter(c => HP.state.wrong["c:" + c.c]);
        else list = sc.chars;
        list = sortList(list);
        count.textContent = list.length.toLocaleString() + "자" + (filter === "write" ? " · " + HP.grade().label + " 쓰기 출제 범위" : "");
        grid.innerHTML = "";
        shown = 0;
        paintList();
      };
      const cell = c => {
        const st = HP.charState(c.c);
        const hide = disp === "garim" || disp === "hanja";
        const sub = hide ? ""
          : disp === "eum" ? E(c.e)
          : E(c.h) + " " + E(c.e);
        return '<button class="hcell ' + st + " " + (HP.state.wrong["c:" + c.c] ? "wrong " : "") + (HP.state.marks[c.c] ? "bookmark" : "") +
          '" data-c="' + c.c + '"><b>' + c.c + "</b>" + (sub ? "<span>" + sub + "</span>" : "") + "</button>";
      };
      renderList();
      const dispSel = view.querySelector("#dispSel"), sortSel = view.querySelector("#sortSel");
      if (dispSel) { dispSel.value = disp; dispSel.addEventListener("change", () => { disp = dispSel.value; prefs.disp = disp; HP.save(); renderList(); }); }
      if (sortSel) { sortSel.value = prefs.sort || "ganada"; sortSel.addEventListener("change", () => { prefs.sort = sortSel.value; HP.save(); renderList(); }); }
      view.querySelector("#filters").addEventListener("click", e => {
        const b = e.target.closest("[data-f]"); if (!b) return;
        filter = b.dataset.f;
        view.querySelectorAll("#filters .pill").forEach(p => p.classList.toggle("on", p === b));
        history.replaceState(null, "", "#/list?f=" + filter);
        renderList();
      });
      grid.addEventListener("click", e => {
        if (e.target.closest("#moreBtn")) { 
          const mb = grid.querySelector("#moreBtn"); if (mb) mb.remove();
          paintList(); 
          return; 
        }
        const b = e.target.closest("[data-c]"); if (b) HP.openDetail(b.dataset.c);
      });
      const q = view.querySelector("#q");
      q.addEventListener("input", () => {
        const s = HP.norm(q.value);
        if (!s) { renderList(); return; }
        const all = HP.org().chars;
        const res = all.filter(c => c.c === s || c.c.includes(s) || HP.norm(c.h).includes(s) || HP.norm(c.e).includes(s) || (c.r && c.r === s)).slice(0, 1000);
        count.textContent = '"' + q.value + '" 검색 ' + res.length + "자";
        grid.innerHTML = res.map(cell).join("") || '<div class="empty" style="grid-column:1/-1">검색 결과가 없습니다</div>';
      });
    }
  };

  // ── 검색 (검색어 · 필기 · 카메라) ─────────
  const HANJA_RE = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/;

  let tessPromise = null;
  function loadTesseract() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    if (tessPromise) return tessPromise;
    tessPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
      s.onload = () => (window.Tesseract ? resolve(window.Tesseract) : reject(new Error("no-tesseract")));
      s.onerror = () => reject(new Error("load-fail"));
      document.head.appendChild(s);
      setTimeout(() => { if (!window.Tesseract) reject(new Error("timeout")); }, 25000);
    });
    tessPromise.catch(() => { tessPromise = null; });
    return tessPromise;
  }

  HP.routes.search = {
    title: "한자 검색",
    render() {
      return '<div class="page-head"><h1>한자 검색</h1><p>' + HP.org().name + " 전체 급수에서 찾습니다</p></div>" +
        '<div class="segbar" id="sTabs">' +
        '<button data-t="type" class="on"><svg><use href="#i-search"/></svg><span>검색어</span></button>' +
        '<button data-t="hand"><svg><use href="#i-pen"/></svg><span>필기</span></button>' +
        '<button data-t="cam"><svg><use href="#i-cam"/></svg><span>카메라</span></button>' +
        "</div>" +
        '<div class="spanel" data-p="type">' +
        '<div class="searchbar"><svg><use href="#i-search"/></svg><input id="q" placeholder="한자, 음, 뜻으로 검색" inputmode="search" autocomplete="off"></div>' +
        '<div class="chiprow" id="quick" style="margin-top:10px"></div>' +
        '<div id="results" style="margin-top:10px"></div>' +
        "</div>" +
        '<div class="spanel" data-p="hand" hidden>' +
        '<div class="handwrap"><div class="handpad"><div class="handpad__grid"></div><div class="handpad__ink" id="handInk"></div></div></div>' +
        '<div class="handclear"><button id="hClear"><svg><use href="#i-close"/></svg> 지우기</button></div>' +
        '<p class="tiny muted" id="hHint" style="text-align:center;min-height:20px">한자를 그려보세요</p>' +
        '<div id="hRes"></div>' +
        "</div>" +
        '<div class="spanel" data-p="cam" hidden>' +
        '<div class="camdrop" id="camDrop"><div class="camph" id="camPh"><svg><use href="#i-cam"/></svg><p>한자가 담긴 사진을 입력해보세요</p></div></div>' +
        '<div class="camrow"><button id="camShoot"><svg><use href="#i-cam"/></svg>촬영</button><button id="camAlbum"><svg><use href="#i-img"/></svg>앨범</button></div>' +
        '<p class="tiny muted" id="camMsg" style="text-align:center;min-height:20px">사진을 찍거나 앨범에서 골라주세요</p>' +
        '<div id="camOut"></div>' +
        '<input type="file" id="fShoot" accept="image/*" capture="environment" hidden>' +
        '<input type="file" id="fAlbum" accept="image/*" hidden>' +
        "</div>";
    },
    mount(r, view) {
      const tabs = view.querySelector("#sTabs");
      const panels = {
        type: view.querySelector('[data-p="type"]'),
        hand: view.querySelector('[data-p="hand"]'),
        cam: view.querySelector('[data-p="cam"]')
      };
      let pad = null, matchTimer = null, camReady = false, handReady = false;

      tabs.addEventListener("click", e => {
        const b = e.target.closest("[data-t]");
        if (!b) return;
        const t = b.dataset.t;
        tabs.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
        Object.keys(panels).forEach(k => { panels[k].hidden = k !== t; });
        if (t === "hand" && !handReady) { handReady = true; initHand(); }
        else if (t === "hand" && pad) requestAnimationFrame(() => pad.redraw());
        if (t === "cam" && !camReady) { camReady = true; initCam(); }
      });

      // ── 검색어 ──
      const q = view.querySelector("#q"), out = view.querySelector("#results"), quick = view.querySelector("#quick");
      const cell = c => '<button class="hcell" data-c="' + c.c + '"><b>' + c.c + "</b><span>" + E(c.h) + " " + E(c.e) + "</span></button>";
      const chips = ["학", "사랑", "사람", "水", "木", "불"];
      quick.innerHTML = '<span class="tiny muted" style="align-self:center;margin-right:4px">빠른 검색</span>' + chips.map(c => '<button class="pill" data-k="' + c + '">' + c + "</button>").join("");
      quick.addEventListener("click", e => { const b = e.target.closest("[data-k]"); if (b) { q.value = b.dataset.k; run(); } });

      function run() {
        const s = HP.norm(q.value);
        if (!s) { out.innerHTML = '<div class="empty"><b>무엇을 찾으시나요?</b>한자, 음, 뜻, 부수로 찾을 수 있습니다</div>'; return; }
        const all = HP.org().chars;
        const byChar = all.filter(c => c.c === s || c.c.indexOf(s) >= 0);
        const byHun = all.filter(c => !byChar.includes(c) && (HP.norm(c.h).indexOf(s) >= 0 || HP.norm(c.e) === s || (c.r && c.r === s)))
          .slice(0, 120);
        const byWord = s.length >= 1 ? HP.data.words.filter(w => HP.norm(w.hangul).indexOf(s) >= 0 || HP.norm(w.def).indexOf(s) >= 0).slice(0, 30) : [];
        let html = "";
        if (byChar.length) html += '<div class="sec-head" style="margin-top:8px"><i></i><h2>글자</h2></div><div class="hgrid">' + byChar.map(cell).join("") + "</div>";
        if (byHun.length) html += '<div class="sec-head" style="margin-top:18px"><i></i><h2>훈·음·부수 (' + byHun.length + ')</h2></div><div class="hgrid">' + byHun.map(cell).join("") + "</div>";
        if (byWord.length) html += '<div class="sec-head" style="margin-top:18px"><i></i><h2>단어</h2></div><div class="card">' + byWord.map(w => '<div class="word"><span class="h">' + w.hanja + '</span><span class="w">' + E(w.hangul) + '</span><span class="d">' + E(w.def).slice(0, 40) + "</span></div>").join("") + "</div>";
        out.innerHTML = html || '<div class="empty"><b>결과가 없습니다</b>다른 글자나 뜻으로 찾아보세요</div>';
      }
      q.addEventListener("input", run);
      out.addEventListener("click", e => { const b = e.target.closest("[data-c]"); if (b) HP.openDetail(b.dataset.c); });
      run();

      // ── 필기 ──
      function initHand() {
        const host = view.querySelector("#handInk");
        const res = view.querySelector("#hRes"), hint = view.querySelector("#hHint");
        const clearBtn = view.querySelector("#hClear");
        pad = HP.pad(host, { color: "#2a2620", onStrokeEnd: () => queueMatch() });
        clearBtn.addEventListener("click", () => {
          pad.clear(); res.innerHTML = ""; hint.textContent = "한자를 그려보세요";
        });
        res.addEventListener("click", e => { const b = e.target.closest("[data-c]"); if (b) HP.openDetail(b.dataset.c); });

        function queueMatch() {
          clearTimeout(matchTimer);
          const strokes = pad.strokes();
          if (!strokes.length) { res.innerHTML = ""; hint.textContent = "한자를 그려보세요"; return; }
          hint.textContent = "그린 모양으로 찾는 중…";
          matchTimer = setTimeout(async () => {
            const found = await HP.matchByStrokes(strokes, 18);
            if (!strokes.length) return;
            if (!found.length) {
              hint.textContent = "획수에 맞는 한자를 찾지 못했어요 · 다시 그려보세요";
              res.innerHTML = "";
              return;
            }
            hint.textContent = "비슷한 한자 " + found.length + "자 · 눌러서 확인하세요";
            res.innerHTML = '<div class="hgrid" style="margin-top:10px">' + found.map(x =>
              '<button class="hcell ' + (x.score > 0.62 ? "best" : "") + '" data-c="' + x.c.c + '"><b>' + x.c.c + "</b><span>" + E(x.c.h) + " " + E(x.c.e) + "</span></button>").join("") + "</div>";
          }, 180);
        }
      }

      // ── 카메라 ──
      function initCam() {
        const drop = view.querySelector("#camDrop"), ph = view.querySelector("#camPh");
        const fShoot = view.querySelector("#fShoot"), fAlbum = view.querySelector("#fAlbum");
        const msg = view.querySelector("#camMsg"), camOut = view.querySelector("#camOut");
        let busy = false;
        view.querySelector("#camShoot").addEventListener("click", () => fShoot.click());
        view.querySelector("#camAlbum").addEventListener("click", () => fAlbum.click());
        fShoot.addEventListener("change", () => handleFile(fShoot.files && fShoot.files[0]));
        fAlbum.addEventListener("change", () => handleFile(fAlbum.files && fAlbum.files[0]));
        camOut.addEventListener("click", e => {
          const b = e.target.closest("[data-c]");
          if (b) HP.openDetail(b.dataset.c);
          const g = e.target.closest("[data-goto]");
          if (g) tabs.querySelector('[data-t="type"]').click();
        });

        function fail(message) {
          msg.textContent = "";
          camOut.innerHTML = '<div class="empty" style="padding:16px 4px"><b>' + message + "</b>인터넷 연결을 확인한 뒤 다시 시도해 주세요.<br>또는 검색어 탭에서 한자를 직접 입력하면 됩니다.</div>" +
            '<button class="btn ghost block" data-goto="type">검색어로 찾기</button>';
        }

        function showOcr(text) {
          const chars = [];
          for (const ch of String(text || "")) if (HANJA_RE.test(ch) && chars.indexOf(ch) < 0) chars.push(ch);
          const known = chars.map(ch => HP.data.aw.byChar.get(ch) || HP.data.gj.byChar.get(ch)).filter(Boolean).slice(0, 60);
          if (!known.length) {
            msg.textContent = "";
            camOut.innerHTML = '<div class="empty" style="padding:16px 4px"><b>사진에서 한자를 찾지 못했어요</b>' +
              (chars.length ? "글자는 보이지만 배정한자 자료에 없는 글자예요." : "글자가 잘 보이게 다시 찍어 보세요.") +
              "<br>밝은 곳에서 한자만 크게 담아 촬영하면 더 잘 찾습니다.</div>";
            return;
          }
          msg.textContent = "사진에서 한자 " + known.length + "자를 찾았어요 · 눌러서 확인하세요";
          camOut.innerHTML = '<div class="hgrid">' + known.map(c =>
            '<button class="hcell" data-c="' + c.c + '"><b>' + c.c + "</b><span>" + E(c.h) + " " + E(c.e) + "</span></button>").join("") + "</div>";
        }

        async function handleFile(file) {
          if (!file || busy) return;
          busy = true;
          camOut.innerHTML = "";
          const url = URL.createObjectURL(file);
          const img = new Image();
          img.onload = async () => {
            try {
              const max = 1100;
              const sc = Math.min(1, max / Math.max(img.width || 1, img.height || 1));
              const cv = document.createElement("canvas");
              cv.width = Math.max(1, Math.round((img.width || 1) * sc));
              cv.height = Math.max(1, Math.round((img.height || 1) * sc));
              cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
              drop.classList.add("has");
              ph.innerHTML = '<img src="' + url + '" alt="선택한 사진">';
              msg.textContent = "사진에서 한자를 찾는 중…";
              const T = await loadTesseract();
              const worker = await T.createWorker("chi_tra", 1, {
                logger: m => {
                  if (m && m.status === "recognizing text") msg.textContent = "사진에서 한자를 찾는 중… " + Math.round((m.progress || 0) * 100) + "%";
                }
              });
              const { data } = await worker.recognize(cv);
              try { await worker.terminate(); } catch (e) {}
              showOcr(data && data.text);
            } catch (err) {
              fail("지금은 사진 인식을 쓸 수 없어요");
            } finally {
              busy = false;
            }
          };
          img.onerror = () => { busy = false; fail("사진을 열지 못했어요"); };
          img.src = url;
        }
      }
    }
  };

  // ── 한자 상세 시트 ───────────────────
  HP.openDetail = function (ch) {
    const c = HP.org().byChar.get(ch) || (HP.data.aw.byChar.get(ch) || HP.data.gj.byChar.get(ch));
    if (!c) return;
    const words = HP.wordsForChar(ch);
    const marked = !!HP.state.marks[ch];
    const known = !!HP.state.known[ch];
    HP.sheet(
      '<div class="hd"><div class="hd__grid" id="hdStage"><span class="ch">' + ch + "</span></div>" +
      '<div class="hd__hun">' + E(c.h) + " " + E(c.e) + "</div>" +
      '<div class="hd__meta">' + (c.r ? "<span>부수 " + c.r + "</span>" : "") + (c.s ? "<span>총 " + c.s + "획</span>" : "") +
      "<span>" + HP.org().name + " " + (HP.org().levels[c.l] || "") + "</span>" + (known ? "<span style=\"color:#2f7d54\">외운 글자</span>" : "") + "</div>" +
      (c.alt && c.alt.length ? '<div class="tiny muted" style="margin-top:8px">' + c.alt.map(E).join(" · ") + "</div>" : "") +
      '<div class="hd__actions"><button class="btn ghost" id="btnMark">' + (marked ? "★ 북마크됨" : "☆ 북마크") + '</button>' +
      '<button class="btn" id="btnPractice">따라 쓰기</button></div></div>' +
      '<div class="hr"></div><div class="tiny muted" style="margin-bottom:4px">대표 단어</div>' +
      (words.length ? '<div class="words">' + words.map(w => '<div class="word"><span class="h">' + w.hanja + '</span><span class="w">' + E(w.hangul) + '</span><span class="d">' + E(w.def).slice(0, 46) + "</span></div>").join("") + "</div>"
        : '<div class="empty" style="padding:18px 0">수록된 대표 단어가 없습니다</div>') +
      '<div class="row" style="margin-top:16px;gap:8px"><button class="btn ghost" id="btnPlay" style="flex:1">획순 재생</button>' +
      '<button class="btn ghost" id="btnKnown" style="flex:1">' + (known ? "외움 해제" : "외운 글자 표시") + "</button></div>",
      {
        mount(sheet, close) {
          const stage = sheet.querySelector("#hdStage");
          const player = HP.strokePlayer(stage, ch, { size: 168, fontSize: 104, showOutline: true });
          sheet.querySelector("#btnPlay").addEventListener("click", () => player.play());
          sheet.querySelector("#btnMark").addEventListener("click", function () {
            if (HP.state.marks[ch]) delete HP.state.marks[ch]; else HP.state.marks[ch] = Date.now();
            HP.save(); this.textContent = HP.state.marks[ch] ? "★ 북마크됨" : "☆ 북마크";
            HP.toast(HP.state.marks[ch] ? "북마크에 담았습니다" : "북마크를 뺐습니다");
          });
          sheet.querySelector("#btnKnown").addEventListener("click", function () {
            if (HP.state.known[ch]) delete HP.state.known[ch]; else { HP.state.known[ch] = 1; delete HP.state.unknown[ch]; }
            HP.save(); this.textContent = HP.state.known[ch] ? "외움 해제" : "외운 글자 표시"; HP.toast("저장했습니다");
          });
          sheet.querySelector("#btnPractice").addEventListener("click", () => { close(); HP.go("write?c=" + ch); });
        }
      }
    );
  };

  // ── 학습할 한자 선택 팝업 (플래시카드·쓰기 공용) ──────────
  HP.openCharPicker = function (opts) {
    opts = opts || {};
    const base = opts.base || [];
    const newSet = new Set(HP.newChars().map(c => c.c));
    const SEL_ORDER = ["known", "confused", "unknown", "unseen"];
    const LABEL = { known: "아는 글자", confused: "헷갈리는 글자", unknown: "모르는 글자", unseen: "아직 안 본 글자" };
    let onlyNew = false, onlyMark = false;
    const sel = { known: false, confused: true, unknown: true, unseen: true };
    if (!base.length) {
      HP.dialog('<div class="dlg__title">학습할 한자 선택</div><p class="dlg__note">이 범위에 한자가 없습니다.</p>' +
        '<div class="dlg__acts"><button class="dlg__cancel" data-x="cancel">닫기</button></div>', {
        onClose: opts.onCancel,
        mount(box, close) {
          box.addEventListener("click", e => { if (e.target.closest('[data-x="cancel"]')) close(); });
        }
      });
      return;
    }

    const filtered = () => base.filter(c => (!onlyNew || newSet.has(c.c)) && (!onlyMark || !!HP.state.marks[c.c]));
    const counts = () => HP.countStates(filtered());
    const target = () => {
      const ct = counts();
      return SEL_ORDER.reduce((s, k) => s + (sel[k] ? ct[k] : 0), 0);
    };

    function html() {
      const ct = counts();
      return '<div class="dlg__title">학습할 한자 선택</div>' +
        (opts.note ? '<p class="dlg__note">' + opts.note + "</p>" : "") +
        '<div class="swrow"><span>신출한자만</span><button class="sw ' + (onlyNew ? "on" : "") + '" data-sw="new" role="switch" aria-checked="' + onlyNew + '"><i></i></button></div>' +
        '<div class="swrow"><span>북마크만</span><button class="sw ' + (onlyMark ? "on" : "") + '" data-sw="mark" role="switch" aria-checked="' + onlyMark + '"><i></i></button></div>' +
        '<div class="dlg__div"></div>' +
        SEL_ORDER.map(k => '<button class="strow ' + k + (sel[k] ? " on" : "") + '" data-st="' + k + '" role="checkbox" aria-checked="' + sel[k] + '">' +
          '<span class="strow__mark"></span><span class="strow__t">' + LABEL[k] + '</span><span class="strow__n">' + ct[k].toLocaleString() + "자</span></button>").join("") +
        '<div class="dlg__total"><span>대상 글자</span><b>' + target().toLocaleString() + "자</b></div>" +
        '<div class="dlg__acts"><button class="dlg__cancel" data-x="cancel">취소</button><button class="dlg__ok" data-x="start">시작하기</button></div>';
    }

    HP.dialog(html(), {
      onClose: opts.onCancel,
      mount(box, close) {
        const redraw = () => { box.innerHTML = html(); };
        box.addEventListener("click", e => {
          const sw = e.target.closest("[data-sw]");
          if (sw) {
            if (sw.dataset.sw === "new") onlyNew = !onlyNew; else onlyMark = !onlyMark;
            redraw(); return;
          }
          const st = e.target.closest("[data-st]");
          if (st) { sel[st.dataset.st] = !sel[st.dataset.st]; redraw(); return; }
          const x = e.target.closest("[data-x]");
          if (!x) return;
          if (x.dataset.x === "cancel") { close(); return; }
          const list = HP.stateList(filtered(), SEL_ORDER.filter(k => sel[k]));
          if (!list.length) { HP.toast("선택한 글자가 없어요 · 상태를 하나 이상 골라주세요"); return; }
          close(true);
          opts.onStart(list);
        });
      }
    });
  };

  function actBar() {
    return '<button class="act act--no" data-s="unknown"><b>✕</b><span>몰라요</span></button>' +
      '<button class="act act--mid" data-s="confused"><b>?</b><span>헷갈려요</span></button>' +
      '<button class="act act--yes" data-s="known"><b>✓</b><span>알아요</span></button>';
  }
  function gradeLabelOf(c) {
    const lv = HP.org().levels || [];
    return lv[c.l] || HP.grade().label;
  }

  // ── 플래시카드 ───────────────────────
  HP.routes.flash = {
    title: "플래시카드",
    bare: true,
    render() { return '<div class="study" id="study"></div>'; },
    mount(r, view) {
      const host = view.querySelector("#study");
      const base = HP.scope().chars;
      HP.openCharPicker({
        base,
        note: HP.org().name + " " + HP.grade().label + " 읽기 범위 " + base.length.toLocaleString() + "자",
        onCancel: () => HP.go("home"),
        onStart: list => startFlash(host, list)
      });
    }
  };

  function startFlash(host, list, opts) {
    opts = opts || {};
    const exitFlash = () => { if (opts.onExit) opts.onExit(); else HP.go("home"); };
    const cards = HP.shuffle(list);
    let i = 0, flipped = false, timer = null, auto = false, dead = false;
    const tally = { known: 0, confused: 0, unknown: 0 };
    host.innerHTML =
      '<div class="st-top">' +
      '<button class="st-play" id="fAuto" aria-label="3초 자동 넘김"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg></button>' +
      '<div class="st-nav"><button class="st-arrow" id="fPrev" aria-label="이전">‹</button><span class="st-pos" id="fPos">1 / 1</span><button class="st-arrow" id="fNext" aria-label="다음">›</button></div>' +
      '<button class="st-quit" id="fQuit">그만하기</button>' +
      "</div>" +
      '<div class="st-bar"><i id="fBar" style="width:0%"></i></div>' +
      '<div class="fcard" id="fCard"><div class="fcard__in" id="fIn"></div></div>' +
      '<div class="st-acts" id="fActs">' + actBar() + "</div>";

    const card = host.querySelector("#fCard"), inner = host.querySelector("#fIn");
    const pos = host.querySelector("#fPos"), bar = host.querySelector("#fBar");
    const autoBtn = host.querySelector("#fAuto");
    const playIcon = '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>';
    const pauseIcon = '<svg viewBox="0 0 24 24"><rect x="7" y="5.5" width="4" height="13" rx="1" fill="currentColor"/><rect x="14" y="5.5" width="4" height="13" rx="1" fill="currentColor"/></svg>';

    function face(c) {
      const words = HP.wordsForChar(c.c).slice(0, 2);
      return '<div class="fcard__face fcard__front">' +
        '<div class="fcard__ch">' + c.c + "</div>" +
        '<div class="fcard__badge">' + gradeLabelOf(c) + "</div>" +
        '<div class="fcard__hint">카드를 탭하여 뒤집기</div></div>' +
        '<div class="fcard__face fcard__back">' +
        '<div class="fcard__ch sm">' + c.c + "</div>" +
        '<div class="fcard__hun">' + E(c.h) + " " + E(c.e) + "</div>" +
        (c.alt && c.alt.length ? '<div class="fcard__alt">' + c.alt.map(E).join(" · ") + "</div>" : "") +
        '<div class="fcard__meta">' +
        (c.s ? "<span>획수 " + c.s + "획</span>" : "") +
        (c.r ? "<span>부수 " + E(c.r) + "</span>" : "") + "</div>" +
        (words.length ? '<div class="fcard__words">' + words.map(w =>
          '<div class="fword"><div class="fword__h">' + w.hanja + " <span>" + E(w.hangul) + "</span></div>" +
          '<div class="fword__d">' + E(w.def).slice(0, 44) + "</div></div>").join("") + "</div>" : "") +
        "</div>";
    }

    function paint() {
      const c = cards[i];
      if (!c) { finish(); return; }
      inner.innerHTML = face(c);
      card.classList.toggle("flip", flipped);
      pos.textContent = (i + 1) + " / " + cards.length;
      bar.style.width = (i / Math.max(1, cards.length) * 100) + "%";
    }

    function finish() {
      stopAuto();
      inner.innerHTML = '<div class="fcard__face fcard__front"><div class="fcard__ch">完</div>' +
        '<div class="fcard__hun">오늘 카드 완료</div>' +
        '<div class="fcard__meta"><span>알아요 ' + tally.known + "</span><span>헷갈려요 " + tally.confused + "</span><span>몰라요 " + tally.unknown + "</span></div></div>";
      card.classList.remove("flip");
      pos.textContent = cards.length + " / " + cards.length;
      bar.style.width = "100%";
      host.querySelector("#fActs").innerHTML = '<button class="act act--yes" style="grid-column:1/-1;flex-direction:row;justify-content:center;gap:8px" id="fDone"><b>' + (opts.onDone ? "›" : "✓") + "</b><span>" + (opts.onDone ? "다음: 확인 퀴즈" : "그만하기") + "</span></button>";
      host.querySelector("#fDone").addEventListener("click", () => {
        dead = true;
        if (opts.onDone) opts.onDone(); else exitFlash();
      });
    }

    function stopAuto() {
      auto = false;
      if (timer) { clearTimeout(timer); timer = null; }
      if (autoBtn) { autoBtn.classList.remove("on"); autoBtn.innerHTML = playIcon; }
      if ("speechSynthesis" in window) { try { window.speechSynthesis.cancel(); } catch (e) {} }
    }
    function stepAuto() {
      if (!auto || dead) return;
      const st = HP.settings();
      const wait = (flipped ? st.flashBack : st.flashFront) * 1000;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        if (!auto || dead) return;
        if (!flipped) { flipTo(true); stepAuto(); }
        else { next(); if (auto && !dead && cards[i]) stepAuto(); }
      }, wait);
    }
    function startAuto() {
      auto = true;
      autoBtn.classList.add("on");
      autoBtn.innerHTML = pauseIcon;
      stepAuto();
    }
    function flipTo(on) {
      const c = cards[i];
      if (!c) return;
      const was = flipped;
      flipped = !!on;
      card.classList.toggle("flip", flipped);
      if (flipped && !was) speakHanja(c);
    }

    function next() {
      if (i >= cards.length - 1) { i = cards.length; flipped = false; finish(); return; }
      i++; flipped = false; paint();
    }
    function prev() { if (i > 0) { i--; flipped = false; paint(); } }

    card.addEventListener("click", () => { if (!cards[i]) return; flipTo(!flipped); });
    host.querySelector("#fNext").addEventListener("click", () => { next(); });
    host.querySelector("#fPrev").addEventListener("click", () => { prev(); });
    autoBtn.addEventListener("click", () => { if (auto) stopAuto(); else startAuto(); });
    host.querySelector("#fQuit").addEventListener("click", () => { dead = true; stopAuto(); exitFlash(); });
    host.querySelector("#fActs").addEventListener("click", e => {
      const b = e.target.closest("[data-s]");
      if (!b) return;
      const c = cards[i];
      if (!c) return;
      const st = b.dataset.s;
      HP.setCharState(c.c, st);
      tally[st]++;
      next();
    });
    HP._cleanups.push(() => { dead = true; stopAuto(); });
    paint();
  }

  // ── 쓰기 연습 ────────────────────────
  HP.routes.write = {
    title: "쓰기 연습",
    bare: true,
    render() { return '<div class="study study--write" id="study"></div>'; },
    mount(r, view) {
      const host = view.querySelector("#study");
      const ws = HP.writeScope();
      const base = ws.length ? ws : HP.newChars();
      if (r.params.c) {
        const ch = r.params.c;
        let one = base.filter(x => x.c === ch);
        if (!one.length) {
          const rec = HP.org().byChar.get(ch) || HP.data.aw.byChar.get(ch) || HP.data.gj.byChar.get(ch);
          one = rec ? [rec] : [];
        }
        if (one.length) { startWrite(host, one, 0); return; }
      }
      HP.openCharPicker({
        base,
        note: (ws.length ? "쓰기 출제 범위 " + base.length.toLocaleString() + "자" : "이 급수는 쓰기 문제가 없어 신출한자 " + base.length.toLocaleString() + "자") + "에서 고릅니다",
        onCancel: () => HP.go("home"),
        onStart: list => startWrite(host, list, 0)
      });
    }
  };

  function startWrite(host, list, startIdx, opts) {
    opts = opts || {};
    const exitWrite = () => { if (opts.onExit) opts.onExit(); else HP.go("home"); };
    let i = Math.max(0, startIdx || 0), modeIdx = 0, guide = null, pad = null, dead = false;
    const MODES = ["num", "plain", "none"];
    const MLABEL = ["획+획순 표시", "획만 표시", "미표시"];
    host.innerHTML =
      '<div class="st-top">' +
      '<div class="st-nav"><button class="st-arrow" id="wPrev" aria-label="이전">‹</button><span class="st-pos" id="wPos">1 / 1</span><button class="st-arrow" id="wNext" aria-label="다음">›</button></div>' +
      '<button class="st-quit" id="wQuit">그만하기</button>' +
      "</div>" +
      '<div class="st-bar"><i id="wBar" style="width:0%"></i></div>' +
      '<div class="wp-tools"><button class="wp-tool" id="wUndo">↶ 1획 지우기</button><button class="wp-tool" id="wClear">모두 지우기</button></div>' +
      '<div class="wp-wrap" id="wpWrap"><div class="wp-stage" id="wpStage">' +
      '<div class="wp-grid"><i></i></div>' +
      '<div class="wp-guide" id="wpGuide"></div>' +
      '<div class="wp-fallback" id="wpFallback"></div>' +
      '<div class="wp-pad" id="wpPad"></div>' +
      "</div></div>" +
      '<div class="wp-togs"><button class="wp-tog" id="wMode">획+획순 표시</button><button class="wp-play" id="wPlay"><b>▶</b> 재생</button></div>' +
      '<div class="wp-info"><div class="wp-hun" id="wHun">—</div><div class="wp-meta" id="wMeta"></div></div>' +
      '<div class="st-acts" id="wActs">' + actBar() + "</div>";

    const wrap = host.querySelector("#wpWrap"), stage = host.querySelector("#wpStage");
    const hunEl = host.querySelector("#wHun"), metaEl = host.querySelector("#wMeta");
    const posEl = host.querySelector("#wPos"), barEl = host.querySelector("#wBar");
    const modeBtn = host.querySelector("#wMode"), playBtn = host.querySelector("#wPlay");

    pad = HP.pad(host.querySelector("#wpPad"), { color: "#2a2620" });

    function fit() {
      const w = wrap.clientWidth, h = wrap.clientHeight;
      const s = Math.max(120, Math.min(w, h));
      stage.style.width = s + "px";
      stage.style.height = s + "px";
      if (guide && guide.resize) guide.resize();
      pad && pad.redraw();
    }

    function load() {
      const c = list[i];
      if (!c) return;
      pad.clear();
      host.querySelector("#wpFallback").innerHTML = "";
      if (guide) { guide.destroy(); guide = null; }
      fit();
      const g = HP.writeGuide(host.querySelector("#wpGuide"), c.c, { mode: MODES[modeIdx] });
      guide = g;
      // CDN 자료가 없을 때를 대비한 안내 글자
      setTimeout(() => {
        if (dead || !g.ready) {
          if (MODES[modeIdx] !== "none") host.querySelector("#wpFallback").textContent = c.c;
        } else {
          host.querySelector("#wpFallback").textContent = "";
        }
      }, 2600);
      hunEl.textContent = c.h + " " + c.e;
      metaEl.textContent = gradeLabelOf(c) + " · " + (c.s ? c.s + "획" : "");
      posEl.textContent = (i + 1) + " / " + list.length;
      barEl.style.width = (i / Math.max(1, list.length) * 100) + "%";
    }

    function next() { if (i < list.length - 1) { i++; load(); } }
    function prev() { if (i > 0) { i--; load(); } }

    host.querySelector("#wNext").addEventListener("click", next);
    host.querySelector("#wPrev").addEventListener("click", prev);
    host.querySelector("#wQuit").addEventListener("click", () => { dead = true; exitWrite(); });
    host.querySelector("#wUndo").addEventListener("click", () => pad.undo());
    host.querySelector("#wClear").addEventListener("click", () => pad.clear());
    modeBtn.addEventListener("click", () => {
      modeIdx = (modeIdx + 1) % 3;
      modeBtn.textContent = MLABEL[modeIdx];
      if (guide) guide.setMode(MODES[modeIdx]);
      host.querySelector("#wpFallback").textContent = MODES[modeIdx] !== "none" ? host.querySelector("#wpFallback").textContent : "";
    });
    playBtn.addEventListener("click", () => { if (guide) guide.play(); });
    host.querySelector("#wActs").addEventListener("click", e => {
      const b = e.target.closest("[data-s]");
      if (!b) return;
      const c = list[i];
      if (!c) return;
      HP.setCharState(c.c, b.dataset.s);
      if (i >= list.length - 1) {
        HP.toast("마지막 글자까지 봤어요");
        host.querySelector("#wActs").innerHTML = '<button class="act act--yes" style="grid-column:1/-1;flex-direction:row;justify-content:center;gap:8px" id="wDone"><b>✓</b><span>그만하기</span></button>';
        host.querySelector("#wDone").addEventListener("click", () => { dead = true; exitWrite(); });
      } else next();
    });

    const onResize = () => { if (!dead) fit(); };
    window.addEventListener("resize", onResize);
    HP._cleanups.push(() => {
      dead = true;
      window.removeEventListener("resize", onResize);
      if (pad) pad.destroy();
      if (guide) guide.destroy();
    });

    requestAnimationFrame(() => { fit(); load(); });
  }

  // ── 실력확인 허브 ────────────────────
  HP.routes.exam = {
    title: "실력확인",
    render() {
      const g = HP.grade();
      const exams = HP.data.exams.filter(e => e.grade === g.id && e.org === HP.state.org);
      return '<div class="page-head"><h1>실력확인</h1><p>' + HP.org().name + " " + g.label + " · " + g.total + "문항 · 합격 " + g.pass + "문항</p></div>" +
        '<div class="menu">' +
        menuItem("exam", "실제 기출문제", exams.length ? "제" + Math.max(...exams.map(e => e.round)) + "회까지 " + exams.length + "회분 수록" : "이 급수는 기출 자료 준비 중", "exam-real", exams.length + "회") +
        menuItem("mock", "실전 모의고사 (예상문제)", "실제 출제 비중·문항 수·시간 그대로", "mock") +
        menuItem("list", "유형별 집중 퀴즈", "약한 유형만 골라 10문항", "quiz") +
        menuItem("pen", "쓰기 시험", "훈음·단어 빈칸 보고 백지에 쓰기", "write-exam") +
        "</div>" +
        '<div class="card" style="margin-top:16px"><div class="tiny muted" style="line-height:1.7">' +
        "· 실제 기출문제는 한국어문회가 공개한 회차의 문제와 정답을 그대로 수록했습니다.<br>" +
        "· 모의고사는 실제 시험지의 출제 비중(독음·훈음·반의어·유의어·동음이의어·완성형·뜻풀이·약자·쓰기)을 따라 배정한자에서 새로 만든 예상문제입니다.<br>" +
        "· 쓰기 문제는 " + (HP.state.org === "aw" ? (g.write ? g.write.toLocaleString() + "자 쓰기 범위" : "이 급수는 쓰기 미출제") : "배정한자 전체") + "에서만 나옵니다." +
        "</div></div>";
    }
  };

  // ── 실제 기출 목록 ───────────────────
  HP.routes["exam-real"] = {
    title: "실제 기출문제",
    render() {
      const g = HP.grade();
      const exams = HP.data.exams.filter(e => e.grade === g.id && e.org === HP.state.org)
        .sort((a, b) => b.round - a.round);
      if (!exams.length) {
        return '<div class="page-head"><h1>실제 기출문제</h1><p>' + HP.org().name + " " + g.label + "</p></div>" +
          '<div class="empty"><b>이 급수의 기출문제는 준비 중입니다</b>현재 어문회 8급·7급Ⅱ·7급·6급Ⅱ·6급·5급Ⅱ·5급의 제113·114회를 수록했습니다.</div>' +
          '<a class="btn ghost block" href="#/mock">대신 모의고사 풀기</a>';
      }
      return '<div class="page-head"><h1>실제 기출문제</h1><p>' + HP.org().name + " " + g.label + " · 회차를 골라 실제 시험처럼 풀어 보세요</p></div>" +
        exams.map(e => '<button class="examcard" data-id="' + e.id + '"><span class="rnd">제<b>' + e.round + "</b>회</span>" +
          '<span><span class="t">' + e.gradeLabel + " 기출문제</span><span class=\"s\">" + (e.date ? e.date + " 시행 · " : "") + e.total + "문항 · " + e.minutes + "분 · 합격 " + e.pass + "문항" +
          (e.skipped ? " · 그림문항 " + e.skipped + "개 제외" : "") + "</span></span>" +
          '<span class="go"><svg><use href="#i-chev"/></svg></span></button>').join("") +
        '<p class="tiny muted" style="margin-top:14px;line-height:1.7">' +
        (HP.state.org === "gj"
          ? "출처: 대한검정회 공개 기출문제(정답·해설 포함)<br>기출문제의 저작권은 사단법인 대한검정회에 있습니다."
          : "출처: 한국어문회 공개 기출문제(제113회 2026.05.23. / 제114회 2026.08.22.)<br>기출문제의 저작권은 사단법인 한국어문회에 있습니다.") + "</p>";
    },
    mount(r, view) {
      view.addEventListener("click", e => {
        const b = e.target.closest("[data-id]");
        if (b) HP.go("run?id=" + b.dataset.id);
      });
    }
  };

  // ── 기록 ─────────────────────────────
  HP.routes.records = {
    title: "돌아보기",
    render() {
      const st = HP.state;
      const marks = Object.keys(st.marks).length, wrong = Object.keys(st.wrong).length;
      const att = st.attempts.slice(-3).reverse();
      return '<div class="page-head"><h1>돌아보기</h1><p>북마크·오답·학습 기록</p></div>' +
        '<div class="menu">' +
        menuItem("bookmark", "북마크 모아보기", "급수 상관없이 모아 보기", "bookmarks", marks || "") +
        menuItem("wrong", "오답노트", "틀린 글자와 문제 복습", "wrong", wrong || "") +
        menuItem("stats", "학습 통계", "진도율·정답률·취약 유형", "stats") +
        "</div>" +
        (att.length ? sec("최근 응시", '<div class="card">' + att.map(a =>
          '<div class="spread" style="padding:8px 0;border-bottom:1px dashed var(--line-2)"><div><div style="font-weight:700;font-size:14px">' + E(a.title) + '</div><div class="tiny muted">' + a.date + " · " + E(a.gradeLabel || "") + '</div></div><div style="font-family:var(--serif);font-weight:800;font-size:18px">' + a.correct + "<small style=\"font-size:12px;color:var(--ink-3)\">/" + a.scored + "</small></div></div>").join("") + "</div>") : "");
    }
  };

  HP.routes.bookmarks = {
    title: "북마크",
    render() {
      const all = Object.keys(HP.state.marks);
      if (!all.length) return '<div class="page-head"><h1>북마크</h1><p>급수 상관없이 모아 봅니다</p></div><div class="empty"><b>북마크한 글자가 없습니다</b>한자 상세에서 ☆ 북마크를 눌러 담아 보세요</div>';
      const chars = all.map(c => HP.data.aw.byChar.get(c) || HP.data.gj.byChar.get(c)).filter(Boolean);
      return '<div class="page-head"><h1>북마크</h1><p>' + chars.length + "자 · 급수 상관없이 모아 봅니다</p></div>" +
        '<div class="hgrid">' + chars.map(c => '<button class="hcell bookmark" data-c="' + c.c + '"><b>' + c.c + "</b><span>" + E(c.h) + " " + E(c.e) + "</span></button>").join("") + "</div>";
    },
    mount(r, view) {
      view.addEventListener("click", e => { const b = e.target.closest("[data-c]"); if (b) HP.openDetail(b.dataset.c); });
    }
  };

  HP.routes.wrong = {
    title: "오답노트",
    render() {
      const items = Object.values(HP.state.wrong).sort((a, b) => (b.t || 0) - (a.t || 0));
      if (!items.length) return '<div class="page-head"><h1>오답노트</h1><p>틀린 글자와 문제를 모읍니다</p></div><div class="empty"><b>아직 틀린 문제가 없습니다</b>모의고사나 기출문제를 풀면 자동으로 쌓입니다</div>';
      const chars = items.filter(x => x.kind === "char");
      const qs = items.filter(x => x.kind !== "char");
      let html = '<div class="page-head"><h1>오답노트</h1><p>' + items.length + "건 · 다시 풀어 보세요</p></div>";
      if (chars.length) html += '<div class="sec-head" style="margin-top:6px"><i></i><h2>틀린 글자 (' + chars.length + ")</h2></div><div class=\"hgrid\">" +
        chars.map(x => { const c = HP.data.aw.byChar.get(x.c) || HP.data.gj.byChar.get(x.c); return c ? '<button class="hcell wrong" data-c="' + c.c + '"><b>' + c.c + "</b><span>" + E(c.h) + " " + E(c.e) + "</span></button>" : ""; }).join("") + "</div>";
      if (qs.length) html += '<div class="sec-head" style="margin-top:18px"><i></i><h2>틀린 문제 (' + qs.length + ")</h2></div><div class=\"card\">" +
        qs.slice(0, 40).map(x => '<div class="review-item"><span class="mark no">✕</span><div class="body"><div class="qn">' + E(x.src || "모의고사") + " · " + E(x.qtype || "") + '</div><div class="q">' + E(x.q || "") + '</div><div class="a">정답 <b>' + E(x.a2 || x.a || "") + "</b>" + (x.mine ? " · 내 답 " + E(x.mine) : "") + "</div></div></div>").join("") + "</div>" +
        '<button class="btn block" id="clearWrong" style="margin-top:12px;background:#fff;color:var(--ink-2);border-color:var(--line);box-shadow:none">오답노트 비우기</button>';
      return html;
    },
    mount(r, view) {
      view.addEventListener("click", e => {
        const b = e.target.closest("[data-c]"); if (b) HP.openDetail(b.dataset.c);
        if (e.target.id === "clearWrong") {
          HP.state.wrong = {}; HP.save(); HP.render(); HP.toast("오답노트를 비웠습니다");
        }
      });
    }
  };

  HP.routes.stats = {
    title: "학습 통계",
    render() {
      const sc = HP.scope(), g = HP.grade();
      const total = sc.chars.length || 1;
      const st = HP.countStates(sc.chars);
      const learned = st.known + st.confused + st.unknown;
      const unseen = st.unseen;
      const pct = Math.round(learned / total * 1000) / 10;          // 26.0%
      const learnPct = Math.round(learned / total * 100);
      const unseenPct = 100 - learnPct;
      const att = HP.state.attempts;
      const totQ = att.reduce((s, a) => s + a.scored, 0), totC = att.reduce((s, a) => s + a.correct, 0);
      const rate = totQ ? Math.round(totC / totQ * 100) : 0;
      const wrongCount = Object.keys(HP.state.wrong || {}).filter(k => k.indexOf("c:") === 0).length;
      const byType = {};
      att.forEach(a => (a.types || []).forEach(t => {
        byType[t.t] = byType[t.t] || { c: 0, n: 0 }; byType[t.t].c += t.c; byType[t.t].n += t.n;
      }));
      const typeRows = Object.entries(byType).sort((a, b) => (a[1].c / a[1].n) - (b[1].c / b[1].n)).slice(0, 6);
      const TN = { reading: "독음", hunum: "훈음", "hunum-mc": "훈음 고르기", "hun-mc": "훈 고르기", "eum-mc": "음 고르기", "meaning-mc": "한자 고르기", "word-mc": "한자어 찾기", antonym: "반의어", synonym: "유의어", homophone: "동음이의어", definition: "뜻풀이", idiom: "성어", yakja: "약자", write: "쓰기" };
      const C = 2 * Math.PI * 52;
      const dash = (C * pct / 100).toFixed(1);
      const bar = (label, n, p, color) => '<div class="pbar"><div class="pbar__top"><span>' + label + "</span><b style=\"color:" + color + "\">" + n.toLocaleString() + "</b></div>" +
        '<span class="pbar__track"><i style="width:' + Math.max(n > 0 ? 2 : 0, p) + "%;background:" + color + '"></i></span></div>';
      return '<div class="page-head"><h1>학습 통계</h1><p>' + HP.org().name + " " + g.label + " 기준</p></div>" +
        // ① 전체 진도 도넛
        '<div class="prog-card">' +
        '<div class="donut"><svg viewBox="0 0 120 120" aria-hidden="true">' +
        '<circle class="donut__bg" cx="60" cy="60" r="52"/>' +
        '<circle class="donut__fg" cx="60" cy="60" r="52" stroke-dasharray="' + dash + " " + C.toFixed(1) + '" transform="rotate(-90 60 60)"/>' +
        "</svg><div class=\"donut__txt\"><b>" + pct.toFixed(1) + '%</b><span>전체 진도</span></div></div>' +
        '<div class="prog-card__foot">' + learned.toLocaleString() + " / " + sc.chars.length.toLocaleString() + "자 학습</div>" +
        "</div>" +
        // ② 학습 진척도
        '<div class="card stat-card"><div class="stat-card__t">학습 진척도</div>' +
        bar("전체 한자", sc.chars.length, 100, "#5b5850") +
        bar("학습 완료", learned, learnPct, "#3f8b5a") +
        bar("미학습", unseen, unseenPct, "#a9a49a") +
        "</div>" +
        // ③ 내 한자 상태
        '<div class="card stat-card"><div class="stat-card__t">내 한자 상태</div>' +
        bar("모르는 글자", st.unknown, Math.round(st.unknown / total * 100), "#c0392f") +
        bar("헷갈리는 글자", st.confused, Math.round(st.confused / total * 100), "#c99a2e") +
        bar("아는 글자", st.known, Math.round(st.known / total * 100), "#3f8b5a") +
        "</div>" +
        // 시험 기록 요약
        '<div class="stat-grid" style="margin-top:14px"><div class="stat"><div class="k">정답률</div><div class="v">' + rate + '<small>%</small></div></div>' +
        '<div class="stat"><div class="k">응시</div><div class="v">' + att.length + '<small>회</small></div></div>' +
        '<div class="stat"><div class="k">오답</div><div class="v">' + wrongCount + '<small>자</small></div></div>' +
        '<div class="stat"><div class="k">아는 글자</div><div class="v">' + st.known.toLocaleString() + '<small>자</small></div></div></div>' +
        (typeRows.length ? '<div class="card"><div class="tiny muted" style="margin-bottom:8px">유형별 정답률 (취약한 순)</div><div class="bars">' +
          typeRows.map(([k, v]) => '<div class="row"><span class="k">' + (TN[k] || k) + '</span><span class="track"><i style="width:' + Math.round(v.c / v.n * 100) + '%"></i></span><span class="v">' + Math.round(v.c / v.n * 100) + "%</span></div>").join("") + "</div></div>" : "") +
        (att.length ? '<div class="card"><div class="tiny muted" style="margin-bottom:6px">최근 응시</div>' + att.slice(-6).reverse().map(a =>
          '<div class="spread" style="padding:7px 0;border-bottom:1px dashed var(--line-2)"><span class="small">' + E(a.title) + '</span><span class="small" style="font-weight:800">' + a.correct + "/" + a.scored + "</span></div>").join("") + "</div>" : "");
    }
  };

  // ── 설정 ─────────────────────────────
  function stgRow(icon, title, sub, act) {
    return '<button class="stg-row" ' + (act ? 'data-act="' + act + '"' : "") + ">" +
      '<span class="stg-row__ic"><svg><use href="#' + icon + '"/></svg></span>' +
      '<span class="stg-row__b"><b>' + title + "</b><i>" + sub + "</i></span>" +
      (act ? '<svg class="stg-row__chev"><use href="#i-chev"/></svg>' : "") +
      "</button>";
  }
  function stgToggle(icon, title, sub, on) {
    return '<div class="stg-row">' +
      '<span class="stg-row__ic"><svg><use href="#' + icon + '"/></svg></span>' +
      '<span class="stg-row__b"><b>' + title + "</b><i>" + sub + "</i></span>" +
      '<button class="sw ' + (on ? "on" : "") + '" data-toggle="speak" role="switch" aria-checked="' + !!on + '"><i></i></button>' +
      "</div>";
  }

  function speakHanja(c) {
    if (!HP.settings().speak || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(c.h + " " + c.e);
      u.lang = "ko-KR";
      u.rate = 0.92;
      const v = (window.speechSynthesis.getVoices() || []).find(x => /ko/i.test(x.lang));
      if (v) u.voice = v;
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }

  HP.openFontDialog = function () {
    const st = HP.settings();
    const html = () =>
      '<div class="dlg__title">한자 글꼴 선택</div>' +
      '<button class="fontrow ' + (st.font !== "sans" ? "on" : "") + '" data-f="serif"><span class="fontrow__p serif">漢</span>' +
      '<span class="fontrow__t"><b>궁서</b><i>붓글씨 느낌의 글꼴</i></span><span class="fontrow__ck">✓</span></button>' +
      '<button class="fontrow ' + (st.font === "sans" ? "on" : "") + '" data-f="sans"><span class="fontrow__p sans">漢</span>' +
      '<span class="fontrow__t"><b>고딕</b><i>기기 기본 글꼴</i></span><span class="fontrow__ck">✓</span></button>';
    HP.dialog(html(), {
      mount(box, close) {
        box.addEventListener("click", e => {
          const b = e.target.closest("[data-f]");
          if (!b) return;
          st.font = b.dataset.f;
          HP.save(); HP.applyFont();
          close();
          HP.toast(b.dataset.f === "sans" ? "한자 글꼴을 고딕으로 바꿨습니다" : "한자 글꼴을 궁서로 바꿨습니다");
          HP.render();
        });
      }
    });
  };

  HP.openQuizCountDialog = function () {
    const st = HP.settings();
    const nums = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
    HP.dialog(
      '<div class="dlg__title">퀴즈 출제 문항수</div>' +
      '<p class="dlg__note">유형별 집중 퀴즈에서 한 번에 풀 문항 수입니다.</p>' +
      '<div class="numchips">' + nums.map(n => '<button class="numchip ' + (st.quizCount === n ? "on" : "") + '" data-n="' + n + '"><span>' + (st.quizCount === n ? "✓ " : "") + n + "</span></button>").join("") + "</div>" +
      '<div class="dlg__acts dlg__acts--right"><button class="dlg__cancel" data-x="cancel">취소</button></div>', {
      mount(box, close) {
        box.addEventListener("click", e => {
          const b = e.target.closest("[data-n]");
          if (b) {
            st.quizCount = parseInt(b.dataset.n, 10); HP.save(); close();
            HP.toast("퀴즈 " + st.quizCount + "문항으로 설정했습니다");
            HP.render();
            return;
          }
          if (e.target.closest('[data-x="cancel"]')) close();
        });
      }
    });
  };

  HP.openFlashTimeDialog = function () {
    const st = HP.settings();
    HP.dialog(
      '<div class="dlg__title">플래시카드 자동재생 시간</div>' +
      '<div class="rng"><div class="rng__l">앞면: <b id="vFront">' + st.flashFront + '초</b></div>' +
      '<input type="range" id="rFront" min="1" max="10" step="1" value="' + st.flashFront + '"></div>' +
      '<div class="rng"><div class="rng__l">뒷면: <b id="vBack">' + st.flashBack + '초</b></div>' +
      '<input type="range" id="rBack" min="1" max="10" step="1" value="' + st.flashBack + '"></div>' +
      '<div class="dlg__acts"><button class="dlg__cancel" data-x="cancel">취소</button><button class="dlg__ok" data-x="ok">확인</button></div>', {
      mount(box, close) {
        const rf = box.querySelector("#rFront"), rb = box.querySelector("#rBack");
        const vf = box.querySelector("#vFront"), vb = box.querySelector("#vBack");
        rf.addEventListener("input", () => { vf.textContent = rf.value + "초"; });
        rb.addEventListener("input", () => { vb.textContent = rb.value + "초"; });
        box.addEventListener("click", e => {
          if (e.target.closest('[data-x="cancel"]')) { close(); return; }
          if (e.target.closest('[data-x="ok"]')) {
            st.flashFront = parseInt(rf.value, 10);
            st.flashBack = parseInt(rb.value, 10);
            HP.save(); close();
            HP.toast("앞면 " + st.flashFront + "초 · 뒷면 " + st.flashBack + "초로 저장했습니다");
            HP.render();
          }
        });
      }
    });
  };

  HP.openBackupDialog = function () {
    HP.dialog(
      '<div class="dlg__title">학습 진도 백업/복원</div>' +
      '<p class="dlg__note">학습 기록(진도·북마크·오답·설정)을 JSON 파일로 저장하거나 불러옵니다.</p>' +
      '<button class="btn block" data-bk="save">백업 파일 내려받기</button>' +
      '<button class="btn ghost block" style="margin-top:8px" data-bk="load">JSON 파일 불러오기</button>' +
      '<input type="file" id="bkFile" accept="application/json,.json,text/plain" hidden>' +
      '<textarea id="bkText" class="bktext" placeholder="백업한 JSON 내용을 붙여넣어도 됩니다"></textarea>' +
      '<button class="btn ghost block" data-bk="apply">붙여넣은 내용으로 복원</button>' +
      '<p class="tiny muted" id="bkMsg" style="text-align:center;min-height:18px;margin:8px 0 0"></p>', {
      mount(box, close) {
        const fileEl = box.querySelector("#bkFile"), textEl = box.querySelector("#bkText"), msg = box.querySelector("#bkMsg");
        box.addEventListener("click", e => {
          const b = e.target.closest("[data-bk]");
          if (!b) return;
          const act = b.dataset.bk;
          if (act === "save") {
            const payload = { app: "hanja-pass", v: 1, exportedAt: new Date().toISOString(), state: HP.state };
            const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            const d = new Date();
            a.href = url;
            a.download = "hanja-pass-backup-" + d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0") + ".json";
            document.body.appendChild(a); a.click(); a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 3000);
            msg.textContent = "백업 파일을 저장했습니다";
          } else if (act === "load") {
            fileEl.click();
          } else if (act === "apply") {
            restore(textEl.value, msg);
          }
        });
        fileEl.addEventListener("change", () => {
          const f = fileEl.files && fileEl.files[0];
          if (!f) return;
          const rd = new FileReader();
          rd.onload = () => {
            textEl.value = String(rd.result || "");
            restore(textEl.value, msg);
          };
          rd.readAsText(f);
        });
      }
    });

    function restore(text, msg) {
      let data = null;
      try { data = JSON.parse(String(text || "")); } catch (e) { data = null; }
      const st = data && data.state ? data.state : data;
      if (!st || typeof st !== "object") { if (msg) msg.textContent = "백업 내용을 알아보지 못했어요"; HP.toast("복원할 내용을 알아보지 못했어요"); return; }
      const KEYS = ["org", "gid", "known", "confused", "unknown", "marks", "wrong", "attempts", "flashSeen", "seenToday", "todayDone", "settings", "course", "created"];
      const picked = {};
      let hit = 0;
      KEYS.forEach(k => { if (st[k] !== undefined) { picked[k] = st[k]; hit++; } });
      if (!hit) { if (msg) msg.textContent = "백업 내용을 알아보지 못했어요"; HP.toast("복원할 내용을 알아보지 못했어요"); return; }
      HP.state = Object.assign(HP.state, picked);
      HP.save(); HP.applyFont();
      if (msg) msg.textContent = "복원 완료";
      HP.toast("학습 기록을 복원했습니다");
      HP.render();
    }
  };

  HP.openResetDialog = function () {
    HP.dialog(
      '<div class="dlg__title">모든 데이터 초기화</div>' +
      '<p class="dlg__note">학습 진도, 북마크, 오답 기록이 모두 지워집니다.<br>설정(글꼴·자동재생 시간 등)은 그대로 유지됩니다.</p>' +
      '<div class="dlg__acts"><button class="dlg__cancel" data-x="cancel">취소</button><button class="dlg__ok" data-x="next" style="background:#8d5a3a">다음</button></div>', {
      mount(box, close) {
        box.addEventListener("click", e => {
          if (e.target.closest('[data-x="cancel"]')) { close(); return; }
          if (e.target.closest('[data-x="next"]')) {
            box.innerHTML = '<div class="dlg__title">정말 초기화할까요?</div>' +
              '<p class="dlg__note">되돌릴 수 없습니다. 필요하면 먼저 학습 진도를 백업해 두세요.</p>' +
              '<div class="dlg__acts"><button class="dlg__cancel" data-x="cancel">취소</button><button class="dlg__ok" data-x="do">초기화</button></div>';
          } else if (e.target.closest('[data-x="do"]')) {
            const keepSettings = Object.assign({}, HP.settings());
            HP.resetState();
            HP.state.settings = keepSettings;
            HP.save(); HP.applyFont();
            close();
            HP.go("home");
            HP.toast("모든 학습 기록을 초기화했습니다");
          }
        });
      }
    });
  };

  HP.routes.settings = {
    title: "설정",
    render() {
      const g = HP.grade(), st = HP.settings();
      return '<div class="page-head"><h1>설정</h1><p>학습 환경과 자료 관리</p></div>' +
        '<div class="stg__label">학습 설정</div>' +
        '<div class="stg-card">' +
        stgRow("i-font", "한자 글꼴", st.font === "sans" ? "고딕" : "궁서", "font") +
        '<div class="stg-div"></div>' +
        stgRow("i-exam", "퀴즈 출제 문항수", "한 번에 출제할 문제 수: " + st.quizCount + "문제", "quiz") +
        '<div class="stg-div"></div>' +
        stgRow("i-mock", "플래시카드 자동재생 시간", "앞면 " + st.flashFront + "초 / 뒷면 " + st.flashBack + "초", "ftime") +
        '<div class="stg-div"></div>' +
        stgToggle("i-sound", "플래시카드 읽어주기", st.speak ? "카드 뒷면에서 뜻과 음을 읽어줘요" : "읽어주기가 꺼져 있어요", st.speak) +
        "</div>" +
        '<div class="stg__label">데이터</div>' +
        '<div class="stg-card">' +
        stgRow("i-data", "학습 진도 백업/복원", "다른 기기로 학습 기록 옮기기", "backup") +
        '<div class="stg-div"></div>' +
        stgRow("i-trash", "모든 데이터 초기화", "학습 진도·북마크·오답 기록 초기화", "reset") +
        "</div>" +
        '<div class="stg__label">현재 급수</div>' +
        '<div class="card"><div class="spread"><div><div style="font-weight:800;font-size:16px">' + HP.org().name + " " + g.label + "</div>" +
        '<div class="tiny muted">읽기 ' + g.read.toLocaleString() + "자 · " + (HP.state.org === "aw" ? (g.write ? "쓰기 " + g.write.toLocaleString() + "자" : "쓰기 없음") : "총 " + g.total + "문항") + "</div></div>" +
        '<button class="btn ghost" style="padding:9px 14px" id="chg">변경</button></div></div>' +
        '<div class="card"><div class="tiny muted" style="margin-bottom:8px">배정한자 자료</div>' +
        '<div class="small" style="line-height:1.8">한국어문회 — 공개 급수배정 15개 급수 5,978자 (훈음·부수·획수)<br>대한검정회 — 공개 등급별 선정한자 8급~3급 1,000자 (훈음·예시단어)<br>대표 단어 4,742개</div></div>' +
        '<div class="card"><div class="tiny muted" style="margin-bottom:8px">기출문제</div>' +
        '<div class="small" style="line-height:1.8">한국어문회 공개 기출 제113·114회<br>대한검정회 공개 기출 제106회<br>' + HP.data.exams.length + "개 시험지 · " + HP.data.exams.reduce((s, e) => s + e.total, 0).toLocaleString() + '문항<br><span class="tiny muted">기출문제의 저작권은 각 주관처(한국어문회·대한검정회)에 있습니다.</span></div></div>' +
        '<div class="card"><div class="tiny muted" style="margin-bottom:8px">획순 자료</div><div class="small">hanzi-writer 오픈소스 획순 데이터(CDN)를 사용합니다. 자료가 없는 글자는 격자와 따라쓰기로 연습합니다.</div></div>' +
        '<div class="card"><div class="tiny muted" style="margin-bottom:8px">홈 화면에 앱처럼 설치하기</div>' +
        '<div class="small" style="line-height:1.8">아이폰·아이패드 <b>사파리</b>에서 이 페이지를 연 뒤 <b>공유 → 홈 화면에 추가</b>를 누르면 앱처럼 전체 화면으로 열립니다.<br>안드로이드 크롬은 오른쪽 위 ⋮ → <b>앱 설치</b>입니다.</div></div>' +
        '<p class="tiny muted" style="text-align:center;margin:18px 0 8px">한자패스 v1.1 · 어문회·검정회 한자 시험대비</p>';
    },
    mount(r, view) {
      view.querySelector("#chg").addEventListener("click", HP.openGradePicker);
      const st = HP.settings();
      view.querySelectorAll("[data-act]").forEach(b => b.addEventListener("click", () => {
        const a = b.dataset.act;
        if (a === "font") HP.openFontDialog();
        else if (a === "quiz") HP.openQuizCountDialog();
        else if (a === "ftime") HP.openFlashTimeDialog();
        else if (a === "backup") HP.openBackupDialog();
        else if (a === "reset") HP.openResetDialog();
      }));
      const sw = view.querySelector('[data-toggle="speak"]');
      if (sw) sw.addEventListener("click", () => {
        st.speak = !st.speak; HP.save();
        sw.classList.toggle("on", st.speak);
        sw.setAttribute("aria-checked", String(!!st.speak));
        const sub = sw.parentElement.querySelector("i");
        if (sub) sub.textContent = st.speak ? "카드 뒷면에서 뜻과 음을 읽어줘요" : "읽어주기가 꺼져 있어요";
        HP.toast(st.speak ? "읽어주기를 켰습니다" : "읽어주기를 껐습니다");
      });
    }
  };
  // ══════════ 나만의 서당 ══════════
  const EXAM_DATES = [
    { id: "aw-21", label: "어문회 수시 제21회", date: "2026-12-19", note: "4~8급 · 오전 11시" },
    { id: "aw-22", label: "어문회 수시 제22회", date: "2026-12-19", note: "4~8급 · 오후 2시" }
  ];

  function datePlus(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function daysUntil(iso) {
    if (!iso) return 14;
    const t = new Date(HP.today() + "T00:00:00");
    const d = new Date(iso + "T00:00:00");
    if (isNaN(d.getTime())) return 14;
    return Math.max(1, Math.round((d - t) / 86400000));
  }
  function fmtDate(iso) {
    if (!iso) return "-";
    const p = String(iso).split("-");
    if (p.length < 3) return iso;
    return p[0] + "년 " + parseInt(p[1], 10) + "월 " + parseInt(p[2], 10) + "일";
  }

  function courseOf() { return HP.state.course || null; }
  function courseOrg(c) { return (HP.data && HP.data[c.org]) || HP.org(); }
  function courseLabel(c) { return c.gradeLabel || (HP.data[c.org] && HP.data[c.org].grades.find(g => g[0] === c.gid) || [])[1] || ""; }
  function courseSessionCount(c) { return Math.max(1, Math.ceil(c.chars.length / c.size)); }
  function courseCharsOf(c, i) { return c.chars.slice(i * c.size, (i + 1) * c.size); }
  function courseProgressOf(c) {
    const done = c.done || [];
    let n = 0;
    done.forEach(i => { n += courseCharsOf(c, i).length; });
    return { sessions: courseSessionCount(c), doneSessions: done.length, chars: c.chars.length, doneChars: n };
  }
  function courseNextIndex(c) {
    const done = c.done || [];
    for (let i = 0; i < courseSessionCount(c); i++) if (done.indexOf(i) < 0) return i;
    return -1;
  }
  function courseStreakOf(c) {
    if (!c.lastDate) return 0;
    if (c.lastDate === HP.today()) return c.streak || 1;
    return c.lastDate === datePlus(-1) ? (c.streak || 1) : 0;
  }
  function bumpCourseStreak(c) {
    const t = HP.today();
    if (c.lastDate === t) return;
    c.streak = c.lastDate === datePlus(-1) ? (c.streak || 0) + 1 : 1;
    c.lastDate = t;
  }
  function courseWeakCount(c) {
    let n = 0;
    (c.chars || []).forEach(ch => {
      const st = HP.charState(ch);
      if (st === "confused" || st === "unknown" || HP.state.wrong["c:" + ch]) n++;
    });
    return n;
  }
  function courseCharObjects(c, i) {
    const org = courseOrg(c);
    return courseCharsOf(c, i).map(ch => org.byChar.get(ch) || HP.data.aw.byChar.get(ch) || HP.data.gj.byChar.get(ch)).filter(Boolean);
  }
  function courseProg(c, i) { c.prog = c.prog || {}; if (!c.prog[i]) c.prog[i] = {}; return c.prog[i]; }
  function completeCourseSession(c, i) {
    c.done = c.done || [];
    if (c.done.indexOf(i) < 0) c.done.push(i);
    courseProg(c, i).quiz = 1;
    bumpCourseStreak(c);
    HP.save();
  }

  function optRow(icon, title, sub, value, group, on) {
    return '<button class="opt ' + (on ? "on" : "") + '" data-g="' + group + '" data-v="' + value + '">' +
      '<span class="opt__ic"><svg><use href="#' + icon + '"/></svg></span>' +
      '<span class="opt__b"><b>' + title + "</b><i>" + sub + "</i></span>" +
      '<span class="opt__dot"></span></button>';
  }

  // ── 서당 홈 ──────────────────────────
  HP.routes.seodang = {
    title: "나만의 서당",
    render() {
      const c = courseOf();
      if (!c) {
        return '<div class="sd-empty"><div class="sd-empty__ch">學</div>' +
          "<b>아직 과정이 없어요</b>" +
          "<p>급수와 기간을 정하면 오늘 배울 한자를<br>한 과씩 준비해 드려요.<br>훑어보기 → 플래시카드 → 확인 퀴즈로<br>하루 수업을 마칠 수 있어요.</p>" +
          '<button class="btn block" id="sdNew">새 과정 시작</button></div>' +
          '<p class="tiny muted" style="text-align:center;margin-top:14px">자유학습에서 급수를 먼저 고르면 그 범위로 과정을 만들어 드려요</p>';
      }
      const p = courseProgressOf(c), next = courseNextIndex(c);
      const pct = Math.round(p.doneChars / Math.max(1, p.chars) * 100);
      const nextChars = next >= 0 ? courseCharsOf(c, next).length : 0;
      return '<div class="sd-course">' +
        '<div class="sd-course__top"><span class="sd-course__ic">書</span>' +
        '<div class="sd-course__t"><b>' + courseLabel(c) + " 과정</b><i>" + (c.scope === "new" ? "신출 한자" : c.scope === "write" ? "쓰기 범위" : "전체 한자") + " · " + (c.order === "mix" ? "골고루 섞기" : "급수순") + "</i></div>" +
        '<button class="sd-course__menu" id="sdMenu" aria-label="과정 메뉴">⋯</button></div>' +
        '<div class="sd-bar"><i style="width:' + pct + '%"></i></div>' +
        '<div class="sd-course__meta"><span><b>' + p.doneSessions + "</b>/" + p.sessions + "과 완료</span><span><b>" + p.doneChars.toLocaleString() + "</b>/" + p.chars.toLocaleString() + "자 완료</span></div>" +
        "</div>" +
        '<div class="sd-stats"><div class="sd-stat"><span class="sd-stat__ic"><svg><use href=\"#i-fire\"/></svg></span><div><b>' + courseStreakOf(c) + '일</b><i>연속 수업</i></div></div>' +
        '<div class="sd-stat"><span class="sd-stat__ic"><svg><use href=\"#i-wrong\"/></svg></span><div><b>' + courseWeakCount(c) + '자</b><i>취약 한자</i></div></div></div>' +
        (next >= 0
          ? '<div class="sd-today"><div class="sd-today__t">오늘의 수업</div>' +
          '<div class="sd-today__sub">제' + (next + 1) + "과 · 새 한자 " + nextChars + "자</div>" +
          '<div class="sd-today__flow">훑어보기 → 플래시카드 → 확인 퀴즈</div>' +
          '<button class="btn block" id="sdStart">오늘 수업 시작</button></div>'
          : '<div class="sd-today"><div class="sd-today__t">모든 과를 마쳤어요 🎉</div>' +
          '<div class="sd-today__sub">' + p.sessions + "과 · " + p.chars.toLocaleString() + "자를 끝까지 학습했습니다</div>" +
          '<button class="btn block ghost" id="sdMenu2" style="margin-top:12px">새 과정 시작</button></div>');
    },
    mount(r, view) {
      const c = courseOf();
      const newBtn = view.querySelector("#sdNew");
      if (newBtn) newBtn.addEventListener("click", () => HP.go("course-new"));
      const menu = view.querySelector("#sdMenu") || view.querySelector("#sdMenu2");
      if (menu) menu.addEventListener("click", () => {
        HP.sheet('<div class="sheet__title">과정 메뉴</div><div class="sheet__sub">' + courseLabel(c) + " 과정 · " + courseSessionCount(c) + "회</div>" +
          '<button class="menu-item" data-m="new"><span class="menu-item__icon"><svg><use href="#i-hall"/></svg></span><span class="menu-item__body"><span class="menu-item__title">새 과정 시작</span><span class="menu-item__sub">다른 급수·기간으로 다시 만들기</span></span></button>' +
          '<button class="menu-item" data-m="reset"><span class="menu-item__icon"><svg><use href="#i-trash"/></svg></span><span class="menu-item__body"><span class="menu-item__title">과정 초기화</span><span class="menu-item__sub">진행 기록을 지우고 처음부터</span></span></button>', {
          mount(sheet, close) {
            sheet.addEventListener("click", e => {
              const b = e.target.closest("[data-m]");
              if (!b) return;
              if (b.dataset.m === "new") { close(); HP.go("course-new"); return; }
              close();
              HP.dialog('<div class="dlg__title">과정을 초기화할까요?</div><p class="dlg__note">이 과정의 진행 기록(완료한 과·연속 수업)이 지워집니다. 학습한 한자 상태는 그대로 남습니다.</p>' +
                '<div class="dlg__acts"><button class="dlg__cancel" data-x="no">취소</button><button class="dlg__ok" data-x="yes">초기화</button></div>', {
                mount(box, cls) {
                  box.addEventListener("click", e => {
                    if (e.target.closest('[data-x="no"]')) { cls(); return; }
                    if (e.target.closest('[data-x="yes"]')) {
                      HP.state.course = null; HP.save(); cls(); HP.render();
                      HP.toast("과정을 초기화했습니다");
                    }
                  });
                }
              });
            });
          }
        });
      });
      const start = view.querySelector("#sdStart");
      if (start) start.addEventListener("click", () => { const n = courseNextIndex(c); if (n >= 0) HP.go("lesson?i=" + n); });
    }
  };

  // ── 새 과정 시작 ─────────────────────
  HP.routes["course-new"] = {
    title: "새 과정 시작",
    render() {
      const g = HP.grade(), org = HP.org();
      const all = HP.scope().chars.length, nw = HP.newChars().length, wr = HP.writeScope().length;
      return '<div class="page-head"><h1>새 과정 시작</h1><p>나에게 맞는 학습 과정을 만들어요</p></div>' +
        '<div class="sd-card"><div class="sd-card__q">어떤 급수를 공부할까요?</div>' +
        '<div class="sd-grade"><div class="sd-grade__b"><span>' + org.name + "</span><b>" + g.label + "</b>" +
        "<i>총 " + all.toLocaleString() + "자 중 신출 " + nw.toLocaleString() + "자</i></div>" +
        '<button class="sd-grade__chg" id="csGrade">변경 <svg><use href="#i-chev"/></svg></button></div></div>' +
        '<div class="sd-card"><div class="sd-card__q">학습 대상을 어떻게 할까요?</div>' +
        optRow("i-grid", "전체 한자", all.toLocaleString() + "자를 모두 학습해요.", "all", "scope", true) +
        optRow("i-spark", "신출 한자만", "새로운 " + nw.toLocaleString() + "자만 학습해요.", "new", "scope", false) +
        optRow("i-write", "쓰기 출제 범위만", wr ? wr.toLocaleString() + "자를 학습해요." : "이 급수는 쓰기 범위가 없어요.", "write", "scope", false) +
        "</div>" +
        '<div class="sd-card"><div class="sd-card__q">어떤 기준으로 나눌까요?</div>' +
        optRow("i-flag", "원하는 날짜까지", "날짜에 맞춰 나눠요", "date", "split", true) +
        optRow("i-cal", "시험 일정에 맞추기", "시험일에 맞춰 나눠요", "exam", "split", false) +
        optRow("i-layers", "하루에 N자씩", "매일 같은 새 한자 수로 나눠요", "perday", "split", false) +
        optRow("i-book", "N회 과정", "5회·7회처럼 수업 수로 나눠요", "sessions", "split", false) +
        '<div class="sd-detail" id="csDetail"></div></div>' +
        '<div class="sd-card"><div class="sd-card__q">학습 순서를 어떻게 할까요?</div>' +
        optRow("i-mix", "골고루 섞기", "전 급수를 섞어 매 수업에 고르게 나눠요", "mix", "order", true) +
        optRow("i-stairs", "낮은 급수부터 차례로", "급수 순서대로 올라가요", "grade", "order", false) +
        "</div>" +
        '<div class="sd-preview" id="csPreview"></div>' +
        '<button class="btn block" id="csStart">과정 시작</button>' +
        '<div style="height:10px"></div>';
    },
    mount(r, view) {
      const st = {
        scope: "all", split: "date", order: "mix",
        target: datePlus(14), exam: EXAM_DATES[0].date, examCustom: "",
        perDay: 30, sessN: 10
      };
      const detail = view.querySelector("#csDetail");
      const preview = view.querySelector("#csPreview");

      const baseFor = scope => {
        if (scope === "new") return HP.newChars();
        if (scope === "write") return HP.writeScope().length ? HP.writeScope() : HP.newChars();
        return HP.scope().chars;
      };
      const plan = () => {
        const base = baseFor(st.scope);
        const total = base.length;
        let size = 1;
        if (st.split === "date") size = Math.ceil(total / daysUntil(st.target));
        else if (st.split === "exam") size = Math.ceil(total / daysUntil(st.exam || st.examCustom));
        else if (st.split === "perday") size = Math.max(1, parseInt(st.perDay, 10) || 30);
        else size = Math.ceil(total / Math.max(1, parseInt(st.sessN, 10) || 10));
        size = Math.max(1, Math.min(total || 1, size));
        return { base, total, size, sessions: Math.max(1, Math.ceil((total || 1) / size)) };
      };

      function detailHtml() {
        if (st.split === "date") {
          return '<div class="dbox"><span class="dbox__k">학습 완료일</span>' +
            '<input type="date" id="csDate" value="' + st.target + '">' +
            '<span class="tiny muted">' + daysUntil(st.target) + "일 동안 매일 학습</span></div>";
        }
        if (st.split === "exam") {
          const cur = st.exam || st.examCustom;
          return '<div class="dbox dbox--col"><span class="dbox__k">시험일 선택</span>' +
            '<div class="chiprow">' + EXAM_DATES.map(e => '<button class="pill ' + (cur === e.date && !st.examCustom ? "on" : "") + '" data-exam="' + e.date + '">' + e.label + " · " + fmtDate(e.date) + "</button>").join("") + "</div>" +
            '<div class="chiprow" style="margin-top:6px"><button class="pill ' + (st.examCustom ? "on" : "") + '" data-exam="custom">직접 날짜 선택</button></div>' +
            (st.examCustom ? '<input type="date" id="csExamDate" value="' + st.examCustom + '" style="margin-top:8px">' : "") +
            '<span class="tiny muted">2027년 정기시험 일정은 아직 공고 전이라, 공고된 수시시험 일정으로 맞춰요.</span></div>';
        }
        if (st.split === "perday") {
          return '<div class="dbox"><span class="dbox__k">하루에</span>' +
            '<input type="number" id="csPerDay" min="3" max="200" step="1" value="' + st.perDay + '">' +
            "<span>자씩</span></div>";
        }
        return '<div class="dbox"><span class="dbox__k">수업 횟수</span>' +
          '<input type="number" id="csSess" min="1" max="300" step="1" value="' + st.sessN + '">' +
          "<span>회</span></div>";
      }

      function refresh() {
        view.querySelectorAll(".opt").forEach(o => {
          const g = o.dataset.g, v = o.dataset.v;
          const on = (g === "scope" && st.scope === v) || (g === "split" && st.split === v) || (g === "order" && st.order === v);
          o.classList.toggle("on", on);
        });
        detail.innerHTML = detailHtml();
        const p = plan();
        preview.innerHTML = '<div class="sd-preview__head"><svg><use href="#i-eye"/></svg> 과정 미리보기</div>' +
          '<div class="sd-preview__row"><span>학습 급수</span><b>' + courseLabel({ gradeLabel: HP.grade().label }) + " " + p.total.toLocaleString() + "자</b></div>" +
          '<div class="sd-preview__row"><span>학습 순서</span><b>' + (st.order === "mix" ? "골고루 섞기" : "낮은 급수부터") + "</b></div>" +
          '<div class="sd-preview__row"><span>수업 횟수</span><b>' + p.sessions + "회</b></div>" +
          '<div class="sd-preview__row"><span>한 수업 분량</span><b>약 ' + p.size + "자</b></div>";
      }

      view.addEventListener("click", e => {
        const o = e.target.closest(".opt");
        if (o) {
          const g = o.dataset.g, v = o.dataset.v;
          if (g === "scope") st.scope = v;
          else if (g === "split") st.split = v;
          else if (g === "order") st.order = v;
          refresh();
          return;
        }
        const ex = e.target.closest("[data-exam]");
        if (ex) {
          if (ex.dataset.exam === "custom") { st.examCustom = st.examCustom || datePlus(21); }
          else { st.exam = ex.dataset.exam; st.examCustom = ""; }
          refresh();
          return;
        }
        if (e.target.closest("#csGrade")) { HP.openGradePicker(); return; }
        if (e.target.closest("#csStart")) {
          const p = plan();
          if (!p.total) { HP.toast("학습할 한자가 없습니다 · 다른 급수를 골라주세요"); return; }
          let chars = p.base.map(c => c.c);
          if (st.order === "mix") chars = HP.shuffle(chars);
          else chars = p.base.slice().sort((a, b) => a.l - b.l).map(c => c.c);
          HP.state.course = {
            org: HP.state.org, gid: HP.state.gid, gradeLabel: HP.grade().label,
            scope: st.scope, split: st.split, order: st.order,
            target: st.target, exam: st.exam, perDay: st.perDay, sessN: st.sessN,
            size: p.size, chars, done: [], prog: {}, streak: 0, lastDate: null, createdAt: Date.now()
          };
          HP.save();
          HP.go("seodang");
          HP.toast(p.sessions + "회 과정을 시작합니다");
        }
      });
      view.addEventListener("input", e => {
        const t = e.target;
        if (t.id === "csDate") { st.target = t.value || st.target; refresh(); }
        else if (t.id === "csExamDate") { st.examCustom = t.value; refresh(); }
        else if (t.id === "csPerDay") { st.perDay = t.value; refresh(); }
        else if (t.id === "csSess") { st.sessN = t.value; refresh(); }
      });
      refresh();
    }
  };

  // ── 수업(제N과) ──────────────────────
  HP.routes.lesson = {
    title(r) {
      const c = courseOf();
      const i = parseInt((r && r.params && r.params.i) || "0", 10);
      const n = c ? courseCharsOf(c, i).length : 0;
      return "제" + (i + 1) + "과 · " + n + "자";
    },
    bare: true,
    render() { return '<div class="study lesson" id="study"></div>'; },
    mount(r, view) {
      const host = view.querySelector("#study");
      const c = courseOf();
      if (!c) { HP.go("seodang"); return; }
      const i = Math.max(0, Math.min(courseSessionCount(c) - 1, parseInt(r.params.i || "0", 10)));
      const list = courseCharObjects(c, i);
      const goHub = () => HP.go("lesson?i=" + i);
      const phase = r.params.p || "";
      if (phase === "browse") return renderLessonBrowse(host, c, i, list, goHub);
      if (phase === "flash") {
        return startFlash(host, list, {
          onExit: goHub,
          onDone: () => { courseProg(c, i).flash = 1; HP.save(); HP.go("lesson?i=" + i + "&p=quiz"); }
        });
      }
      if (phase === "quiz") return renderLessonQuiz(host, c, i, list, goHub);
      if (phase === "write") return startWrite(host, lessonWriteList(c, i, list), 0, { onExit: goHub });
      renderLessonHub(host, c, i, list);
    }
  };

  function lessonTop(title, onBack) {
    return '<div class="ls-top"><button class="ls-back" id="lsBack" aria-label="뒤로">‹</button>' +
      '<div class="ls-title">' + title + "</div><span class=\"ls-sp\"></span></div>";
  }
  function bindLessonBack(host, goHub) {
    const b = host.querySelector("#lsBack");
    if (b) b.addEventListener("click", goHub);
  }
  function lessonWriteList(c, i, list) {
    const ws = new Set(HP.writeScope().map(x => x.c));
    const filtered = ws.size ? list.filter(x => ws.has(x.c)) : list;
    return filtered.length ? filtered : list;
  }

  function renderLessonHub(host, c, i, list) {
    const prog = courseProg(c, i);
    const n = list.length;
    const step = (no, icon, title, sub, done, enabled, phase) =>
      '<button class="ls-step ' + (done ? "done" : enabled ? "cur" : "lock") + '" data-p="' + phase + '" ' + (enabled ? "" : "disabled") + ">" +
      '<span class="ls-step__ic"><svg><use href="#' + icon + '"/></svg></span>' +
      '<span class="ls-step__b"><b>' + no + ". " + title + "</b><i>" + sub + "</i></span>" +
      '<span class="ls-step__end">' + (done ? "✓" : enabled ? "›" : '<svg><use href="#i-mock"/></svg>') + "</span></button>";

    host.innerHTML = lessonTop("제" + (i + 1) + "과 · " + n + "자") +
      '<div class="ls-scroll">' +
      '<div class="ls-sect">오늘의 학습 순서</div>' +
      step(1, "i-list", "오늘의 한자 훑어보기", "글자와 음·훈을 한눈에 살펴봐요.", !!prog.browse, true, "browse") +
      step(2, "i-card", "플래시카드", "뜻을 가리고 기억을 꺼내 봐요.", !!prog.flash, !!prog.browse, "flash") +
      step(3, "i-exam", "확인 퀴즈", "오늘 배운 내용을 확인하고 수업을 마쳐요.", !!prog.quiz, !!prog.flash, "quiz") +
      '<div class="ls-sect">선택 수련</div>' +
      '<button class="ls-step cur ls-step--opt" data-p="write">' +
      '<span class="ls-step__ic"><svg><use href="#i-write"/></svg></span>' +
      '<span class="ls-step__b"><b>쓰기 연습 <em>선택</em></b><i>획순 데이터가 있는 오늘의 한자를 연습해요.</i></span>' +
      '<span class="ls-step__end">›</span></button>' +
      '<p class="tiny muted" style="text-align:center;margin-top:18px;line-height:1.7">세 단계를 마치면 오늘 수업이 완료돼요.<br>연속 수업 일수와 취약 한자가 서당에 기록됩니다.</p>' +
      "</div>";

    bindLessonBack(host, () => HP.go("seodang"));
    host.addEventListener("click", e => {
      const b = e.target.closest("[data-p]");
      if (!b || b.disabled) return;
      HP.go("lesson?i=" + i + "&p=" + b.dataset.p);
    });
  }

  function renderLessonBrowse(host, c, i, list, goHub) {
    const rows = list.map(ch =>
      '<button class="bgcell" data-c="' + ch.c + '"><b>' + ch.c + "</b><span>" + E(ch.h) + " " + E(ch.e) + "</span>" +
      '<i>' + (ch.s ? ch.s + "획" : "") + (ch.r ? " · " + E(ch.r) : "") + "</i></button>").join("");
    host.innerHTML = lessonTop("제" + (i + 1) + "과 훑어보기") +
      '<div class="ls-scroll"><p class="ls-note">' + list.length + "자를 살펴봐요. 글자를 누르면 획순과 단어를 볼 수 있어요.</p>" +
      '<div class="bggrid">' + rows + "</div></div>" +
      '<div class="ls-foot"><button class="btn block" id="lsNext">다음: 플래시카드 ›</button></div>';
    bindLessonBack(host, goHub);
    host.querySelector(".bggrid").addEventListener("click", e => {
      const b = e.target.closest("[data-c]");
      if (b) HP.openDetail(b.dataset.c);
    });
    host.querySelector("#lsNext").addEventListener("click", () => {
      courseProg(c, i).browse = 1; HP.save();
      HP.go("lesson?i=" + i + "&p=flash");
    });
  }

  function buildLessonQuiz(list) {
    const pool = list.slice();
    if (pool.length < 2) return [];
    const picked = HP.shuffle(pool).slice(0, Math.min(10, pool.length));
    const qs = [];
    picked.forEach((ch, k) => {
      const others = HP.shuffle(pool.filter(x => x.c !== ch.c)).slice(0, 3);
      if (others.length < 3) return;
      if (k % 2 === 0) {
        const opts = HP.shuffle([ch, ...others]);
        qs.push({ q: "다음 한자의 훈과 음은?", head: ch.c, big: true, opts: opts.map(x => x.h + " " + x.e), ans: ch.h + " " + ch.e, ch });
      } else {
        const opts = HP.shuffle([ch, ...others]);
        qs.push({ q: "다음 훈과 음에 해당하는 한자는?", head: E(ch.h) + " " + E(ch.e), big: false, opts: opts.map(x => x.c), ans: ch.c, ch, hanjaOpts: true });
      }
    });
    return qs;
  }

  function renderLessonQuiz(host, c, i, list, goHub) {
    const qs = buildLessonQuiz(list);
    if (!qs.length) {
      completeCourseSession(c, i);
      host.innerHTML = lessonTop("제" + (i + 1) + "과 확인 퀴즈") +
        '<div class="ls-scroll"><div class="empty"><b>이 과는 퀴즈를 만들 글자가 부족해요</b>수업은 완료로 기록했습니다.</div></div>' +
        '<div class="ls-foot"><button class="btn block" id="lsDone">서당으로</button></div>';
      bindLessonBack(host, goHub);
      host.querySelector("#lsDone").addEventListener("click", () => HP.go("seodang"));
      return;
    }
    let idx = 0, correct = 0, answered = false, wrong = [];

    host.innerHTML = lessonTop("제" + (i + 1) + "과 확인 퀴즈") +
      '<div class="ls-quiz"><div class="qbar"><i id="lqBar" style="width:0%"></i></div><div id="lqBody"></div></div>';

    const bar = host.querySelector("#lqBar"), body = host.querySelector("#lqBody");
    bindLessonBack(host, goHub);

    function paint() {
      const q = qs[idx];
      bar.style.width = (idx / qs.length * 100) + "%";
      body.innerHTML = '<div class="qcard" style="min-height:0;flex:1">' +
        '<div class="qhead"><span class="n">' + (idx + 1) + "</span><span>" + (idx + 1) + " / " + qs.length + "</span><span class=\"type\">확인 퀴즈</span></div>" +
        '<div class="qtext">' + q.q + "</div>" +
        (q.big ? '<div class="big-hanja" style="font-size:96px">' + q.head + "</div>" : '<div class="big-hanja" style="font-size:38px;font-family:var(--serif)">' + q.head + "</div>") +
        '<div class="qopts" id="lqOpts">' + q.opts.map((o, k) => '<button class="qopt" data-o="' + k + '"><span class="num">' + (k + 1) + '</span><span class="txt"><span class="' + (q.hanjaOpts ? "" : "") + '">' + o + "</span></span></button>").join("") + "</div>" +
        '<div class="qfoot" id="lqFoot"></div></div>';
      answered = false;
    }

    body.addEventListener("click", e => {
      const opt = e.target.closest("[data-o]");
      if (opt && !answered) {
        const q = qs[idx];
        const val = q.opts[parseInt(opt.dataset.o, 10)];
        answered = true;
        const ok = val === q.ans;
        if (ok) correct++; else {
          wrong.push(q.ch.c);
          HP.state.wrong["c:" + q.ch.c] = { kind: "char", t: Date.now(), c: q.ch.c };
          HP.save();
        }
        body.querySelectorAll(".qopt").forEach((b, k) => {
          b.disabled = true;
          const v = q.opts[k];
          if (v === q.ans) b.classList.add("ok");
          else if (b === opt && !ok) b.classList.add("no");
        });
        const foot = body.querySelector("#lqFoot");
        foot.innerHTML = '<button class="btn" style="flex:1" id="lqNext">' + (idx + 1 >= qs.length ? "결과 보기" : "다음 문제") + "</button>";
        foot.querySelector("#lqNext").addEventListener("click", () => {
          if (idx + 1 >= qs.length) finish();
          else { idx++; paint(); }
        });
        return;
      }
      if (e.target.closest("#lqDone")) HP.go("seodang");
    });

    function finish() {
      completeCourseSession(c, i);
      bar.style.width = "100%";
      body.innerHTML = '<div class="result" style="display:flex;flex-direction:column;justify-content:flex-start">' +
        '<div class="muted" style="font-size:13.5px">제' + (i + 1) + "과 수업 결과</div>" +
        '<div class="score">' + correct + '<small> / ' + qs.length + "</small></div>" +
        '<div class="verdict ' + (correct / qs.length >= 0.7 ? "pass" : "fail") + '">' + (correct / qs.length >= 0.7 ? "수업 완료!" : "조금 더 복습해요") + "</div>" +
        '<div class="muted" style="margin-top:10px;font-size:13px">오늘 수업을 마쳤어요. 서당에 기록했습니다.</div>' +
        (wrong.length ? '<div class="card" style="margin-top:14px;text-align:left"><div class="tiny muted" style="margin-bottom:6px">틀린 한자 (' + wrong.length + ')</div><div class="hgrid">' + wrong.map(ch => {
          const rec = courseOrg(c).byChar.get(ch) || HP.data.aw.byChar.get(ch) || HP.data.gj.byChar.get(ch);
          return rec ? '<button class="hcell wrong" disabled><b>' + rec.c + "</b><span>" + E(rec.h) + " " + E(rec.e) + "</span></button>" : "";
        }).join("") + "</div></div>" : "") +
        '<div class="qfoot" style="flex-direction:column;gap:8px;margin-top:16px">' +
        '<button class="btn block" id="lqDone">서당으로</button>' +
        '<button class="btn block ghost" id="lqAgain">이 과 다시 하기</button></div></div>';
      body.querySelector("#lqAgain").addEventListener("click", () => HP.go("lesson?i=" + i + "&p=quiz"));
      body.querySelector("#lqDone").addEventListener("click", () => HP.go("seodang"));
    }

    paint();
  }
})();
