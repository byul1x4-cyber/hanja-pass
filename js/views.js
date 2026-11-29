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
        '<button data-o="gj" class="' + (org === "gj" ? "on" : "") + '">대한검정회</button>' +
        '<button disabled style="opacity:.4">한자교육진흥회</button><button disabled style="opacity:.4">상공회의소</button></div>' +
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
      return gradeCard() + progressStrip() +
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
          menuItem("list", "유형별 집중 퀴즈", "독음·훈음·반의어 등 10문항씩", "quiz") +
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
        '<div class="searchbar" style="margin-bottom:12px"><svg><use href="#i-search"/></svg><input id="q" placeholder="한자·훈·음으로 바로 찾기" inputmode="search"></div>' +
        '<div class="hgrid" id="grid"></div>' +
        '<div style="height:20px"></div>';
    },
    mount(r, view) {
      let filter = r.params.f || "all";
      const grid = view.querySelector("#grid"), count = view.querySelector("#listCount");
      let list = [];
      const renderList = () => {
        const sc = HP.scope();
        const w = new Set(HP.writeScope().map(c => c.c));
        if (filter === "write") list = sc.chars.filter(c => w.has(c.c));
        else if (filter === "new") list = HP.newChars();
        else if (filter === "known") list = sc.chars.filter(c => HP.state.known[c.c]);
        else if (filter === "wrong") list = sc.chars.filter(c => HP.state.wrong["c:" + c.c]);
        else list = sc.chars;
        count.textContent = list.length.toLocaleString() + "자" + (filter === "write" ? " · " + HP.grade().label + " 쓰기 출제 범위" : "");
        grid.innerHTML = list.slice(0, 400).map(cell).join("") +
          (list.length > 400 ? '<div class="empty" style="grid-column:1/-1">' + (list.length - 400).toLocaleString() + "자가 더 있습니다 · 검색으로 좁혀 보세요</div>" : "");
      };
      const cell = c => '<button class="hcell ' + (HP.state.known[c.c] ? "known " : "") + (HP.state.wrong["c:" + c.c] ? "wrong " : "") + (HP.state.marks[c.c] ? "bookmark" : "") + '" data-c="' + c.c + '"><b>' + c.c + "</b><span>" + E(c.h) + " " + E(c.e) + "</span></button>";
      renderList();
      view.querySelector("#filters").addEventListener("click", e => {
        const b = e.target.closest("[data-f]"); if (!b) return;
        filter = b.dataset.f;
        view.querySelectorAll("#filters .pill").forEach(p => p.classList.toggle("on", p === b));
        history.replaceState(null, "", "#/list?f=" + filter);
        renderList();
      });
      grid.addEventListener("click", e => {
        const b = e.target.closest("[data-c]"); if (b) HP.openDetail(b.dataset.c);
      });
      const q = view.querySelector("#q");
      q.addEventListener("input", () => {
        const s = HP.norm(q.value);
        if (!s) { renderList(); return; }
        const all = HP.org().chars;
        const res = all.filter(c => c.c === s || c.c.includes(s) || HP.norm(c.h).includes(s) || HP.norm(c.e).includes(s) || (c.r && c.r === s)).slice(0, 120);
        count.textContent = '"' + q.value + '" 검색 ' + res.length + "자";
        grid.innerHTML = res.map(cell).join("") || '<div class="empty" style="grid-column:1/-1">검색 결과가 없습니다</div>';
      });
    }
  };

  // ── 검색 전용 ────────────────────────
  HP.routes.search = {
    title: "한자 검색",
    render() {
      return '<div class="page-head"><h1>한자 검색</h1><p>한자·훈·음·부수·뜻으로 찾습니다 (' + HP.org().name + " 전체 급수)</p></div>" +
        '<div class="searchbar"><svg><use href="#i-search"/></svg><input id="q" placeholder="예: 學, 배울, 학, 宀, 학교" autofocus></div>' +
        '<div class="chiprow" style="margin-top:12px" id="recent"></div>' +
        '<div id="results" style="margin-top:8px"><div class="empty"><b>무엇을 찾으시나요?</b>글자, 뜻, 음, 부수로 검색할 수 있습니다</div></div>';
    },
    mount(r, view) {
      const q = view.querySelector("#q"), out = view.querySelector("#results");
      const recent = view.querySelector("#recent");
      const chips = ["학", "사랑", "사람", "水", "木", "불"];
      recent.innerHTML = '<span class="tiny muted" style="align-self:center;margin-right:4px">빠른 검색</span>' + chips.map(c => '<button class="pill" data-k="' + c + '">' + c + "</button>").join("");
      recent.addEventListener("click", e => { const b = e.target.closest("[data-k]"); if (b) { q.value = b.dataset.k; run(); } });
      function run() {
        const s = HP.norm(q.value);
        if (!s) { out.innerHTML = '<div class="empty"><b>무엇을 찾으시나요?</b>글자, 뜻, 음, 부수로 검색할 수 있습니다</div>'; return; }
        const res = HP.org().chars.filter(c => c.c === s || HP.norm(c.h).includes(s) || HP.norm(c.e) === s || (c.r && c.r === s) ||
          (HP.data.wordsForChar || []).length === 0);
        const byChar = HP.org().chars.filter(c => c.c === s);
        const byHun = HP.org().chars.filter(c => HP.norm(c.h).includes(s) || HP.norm(c.e) === s || (c.r && c.r === s));
        const byWord = HP.data.words.filter(w => HP.norm(w.hangul).includes(s) || HP.norm(w.def).includes(s)).slice(0, 40);
        let html = "";
        if (byChar.length) html += '<div class="sec-head" style="margin-top:8px"><i></i><h2>글자</h2></div><div class="hgrid">' + byChar.map(cell).join("") + "</div>";
        if (byHun.length) html += '<div class="sec-head" style="margin-top:18px"><i></i><h2>훈·음·부수 (' + byHun.length + ")</h2></div><div class=\"hgrid\">" + byHun.slice(0, 120).map(cell).join("") + "</div>";
        if (byWord.length) html += '<div class="sec-head" style="margin-top:18px"><i></i><h2>단어</h2></div><div class="card">' + byWord.map(w => '<div class="word"><span class="h">' + w.hanja + '</span><span class="w">' + E(w.hangul) + '</span><span class="d">' + E(w.def).slice(0, 40) + "</span></div>").join("") + "</div>";
        out.innerHTML = html || '<div class="empty"><b>결과가 없습니다</b>다른 글자나 뜻으로 찾아보세요</div>';
      }
      const cell = c => '<button class="hcell" data-c="' + c.c + '"><b>' + c.c + "</b><span>" + E(c.h) + " " + E(c.e) + "</span></button>";
      q.addEventListener("input", run);
      out.addEventListener("click", e => { const b = e.target.closest("[data-c]"); if (b) HP.openDetail(b.dataset.c); });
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

  // ── 플래시카드 ───────────────────────
  HP.routes.flash = {
    title: "플래시카드",
    render() {
      const sc = HP.scope();
      const pool = sc.chars.filter(c => !HP.state.known[c.c]);
      return '<div class="page-head"><h1>플래시카드</h1><p>' + HP.grade().label + " · 모르는 글자 " + pool.length.toLocaleString() + "자</p></div>" +
        '<div class="flash-wrap"><div class="flash-progress"><span id="fcPos">0 / 0</span><div class="bar"><i id="fcBar" style="width:0%"></i></div><span id="fcKnown">외움 0</span></div>' +
        '<div class="flashcard" id="fc"><div class="q">한자를 보고 훈음을 떠올려 보세요</div><div class="big" id="fcChar">學</div><div class="a" id="fcA" style="display:none"></div></div>' +
        '<div class="flash-actions"><button class="btn unk" id="btnUnknown">모르는 글자</button><button class="btn green" id="btnKnown">아는 글자</button></div>' +
        '<div class="tiny muted" style="text-align:center">카드를 누르면 훈음과 단어가 보입니다 · 아는 글자는 목록에서 빠집니다</div></div>';
    },
    mount(r, view) {
      const sc = HP.scope();
      let pool = HP.shuffle(sc.chars.filter(c => !HP.state.known[c.c]));
      let total = pool.length, i = 0, known = 0;
      const elChar = view.querySelector("#fcChar"), elA = view.querySelector("#fcA"), card = view.querySelector("#fc");
      const pos = view.querySelector("#fcPos"), bar = view.querySelector("#fcBar"), kn = view.querySelector("#fcKnown");
      function show() {
        if (i >= pool.length) {
          card.innerHTML = '<div class="q">오늘의 카드 완료</div><div style="font-family:var(--serif);font-size:44px;margin:14px 0">完</div>' +
            '<div class="muted">' + known + "자를 외움 처리했습니다</div>";
          card.classList.remove("flipped");
          return;
        }
        const c = pool[i];
        elChar.textContent = c.c;
        elA.innerHTML = '<div class="hun">' + E(c.h) + " " + E(c.e) + "</div>" +
          (c.r ? '<div class="tiny muted" style="margin-top:4px">부수 ' + c.r + (c.s ? " · " + c.s + "획" : "") + "</div>" : "");
        const ws = HP.wordsForChar(c.c).slice(0, 3);
        if (ws.length) elA.innerHTML += '<div class="words">' + ws.map(w => '<div class="word"><span class="h">' + w.hanja + '</span><span class="w">' + E(w.hangul) + '</span><span class="d">' + E(w.def).slice(0, 32) + "</span></div>").join("") + "</div>";
        elA.style.display = card.classList.contains("flipped") ? "block" : "none";
        pos.textContent = (i + 1) + " / " + total;
        bar.style.width = (i / Math.max(1, total) * 100) + "%";
        kn.textContent = "외움 " + known;
      }
      card.addEventListener("click", () => {
        card.classList.toggle("flipped");
        elA.style.display = card.classList.contains("flipped") ? "block" : "none";
      });
      view.querySelector("#btnKnown").addEventListener("click", () => {
        const c = pool[i]; if (!c) return;
        HP.state.known[c.c] = 1; delete HP.state.unknown[c.c]; HP.save();
        known++; i++; card.classList.remove("flipped"); show();
      });
      view.querySelector("#btnUnknown").addEventListener("click", () => {
        const c = pool[i]; if (!c) return;
        HP.state.unknown[c.c] = (HP.state.unknown[c.c] || 0) + 1; delete HP.state.known[c.c]; HP.save();
        i++; card.classList.remove("flipped"); show();
      });
      show();
    }
  };

  // ── 쓰기 연습 ────────────────────────
  HP.routes.write = {
    title: "쓰기 연습",
    render(r) {
      const start = r.params.c || null;
      return '<div class="page-head"><h1>쓰기 연습</h1><p id="wSub"></p></div>' +
        '<div class="seg" id="wMode" style="margin-bottom:12px"><button class="on" data-m="write">쓰기 출제 범위</button><button data-m="new">이번 급수 신출</button></div>' +
        '<div class="writer"><div class="writer__stage"><div class="writer__grid"><i></i></div><div id="wAnim" class="dim" style="position:absolute;inset:0"></div><div id="wPad" style="position:absolute;inset:0"></div></div>' +
        '<div class="writer__nav"><button class="nav-btn" id="wPrev"><svg><use href="#i-chev"/></svg></button>' +
        '<div class="writer__info"><div class="ch" id="wChar">學</div><div class="hu" id="wHun">배울 학</div></div>' +
        '<button class="nav-btn next" id="wNext"><svg><use href="#i-chev"/></svg></button></div>' +
        '<div class="tools"><button class="tool" id="tPlay">획순 재생</button><button class="tool" id="tGhost">가이드 글자</button><button class="tool" id="tSpeed">속도 1x</button><button class="tool" id="tUndo">되돌리기</button><button class="tool" id="tClear">지우기</button></div>' +
        '<div class="tiny muted" id="wHint" style="text-align:center;max-width:340px"></div></div>';
    },
    mount(r, view) {
      let mode = "write";
      let list = HP.writeScope().length ? HP.writeScope() : HP.newChars();
      let idx = Math.max(0, list.findIndex(c => c.c === r.params.c));
      if (idx < 0) idx = 0;
      const padHost = view.querySelector("#wPad");
      let pad = HP.pad(padHost, { onDraw: () => {} });
      const chEl = view.querySelector("#wChar"), hunEl = view.querySelector("#wHun");
      const anim = view.querySelector("#wAnim");
      let player = null, showGhost = true, speed = 1;
      const speeds = [1, 1.6, 0.6];

      function load() {
        const c = list[idx];
        if (!c) { chEl.textContent = "—"; hunEl.textContent = "이 범위에 글자가 없습니다"; return; }
        chEl.textContent = c.c; hunEl.textContent = c.h + " " + c.e;
        anim.classList.toggle("dim", showGhost);
        pad.clear();
        anim.innerHTML = "";
        player = HP.strokePlayer(anim, c.c, { size: Math.min(window.innerWidth * 0.86, 340), fontSize: 200, showOutline: false, speed: speed });
        view.querySelector("#wSub").textContent = (mode === "write" ? "쓰기 출제 범위 " : "신출 한자 ") + list.length.toLocaleString() + "자 중 " + (idx + 1) + "번째";
        view.querySelector("#wHint").textContent = c.r ? "부수 " + c.r + (c.s ? " · 총 " + c.s + "획" : "") : "";
      }
      view.querySelector("#wMode").addEventListener("click", e => {
        const b = e.target.closest("[data-m]"); if (!b) return;
        mode = b.dataset.m;
        view.querySelectorAll("#wMode button").forEach(x => x.classList.toggle("on", x === b));
        list = mode === "write" ? (HP.writeScope().length ? HP.writeScope() : HP.newChars()) : HP.newChars();
        idx = 0; load();
      });
      view.querySelector("#wPrev").addEventListener("click", () => { idx = (idx - 1 + list.length) % list.length; load(); });
      view.querySelector("#wNext").addEventListener("click", () => { idx = (idx + 1) % list.length; load(); });
      view.querySelector("#tPlay").addEventListener("click", () => {
        if (!player) return;
        anim.classList.remove("dim");
        player.play();
        setTimeout(() => { if (showGhost) anim.classList.add("dim"); }, 2600);
      });
      view.querySelector("#tGhost").addEventListener("click", function () {
        showGhost = !showGhost; anim.classList.toggle("dim", showGhost); this.classList.toggle("on", showGhost);
      });
      view.querySelector("#tGhost").classList.add("on");
      view.querySelector("#tSpeed").addEventListener("click", function () {
        speed = speeds[(speeds.indexOf(speed) + 1) % speeds.length];
        this.textContent = "속도 " + speed + "x"; load();
      });
      view.querySelector("#tUndo").addEventListener("click", () => pad.undo());
      view.querySelector("#tClear").addEventListener("click", () => pad.clear());
      load();
      HP._cleanups = HP._cleanups || []; HP._cleanups.push(() => pad.destroy());
    }
  };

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
      const known = sc.chars.filter(c => HP.state.known[c.c]).length;
      const unknown = sc.chars.filter(c => HP.state.unknown[c.c]).length;
      const pct = sc.chars.length ? Math.round(known / sc.chars.length * 100) : 0;
      const att = HP.state.attempts;
      const totQ = att.reduce((s, a) => s + a.scored, 0), totC = att.reduce((s, a) => s + a.correct, 0);
      const rate = totQ ? Math.round(totC / totQ * 100) : 0;
      const byType = {};
      att.forEach(a => (a.types || []).forEach(t => {
        byType[t.t] = byType[t.t] || { c: 0, n: 0 }; byType[t.t].c += t.c; byType[t.t].n += t.n;
      }));
      const typeRows = Object.entries(byType).sort((a, b) => (a[1].c / a[1].n) - (b[1].c / b[1].n)).slice(0, 6);
      const TN = { reading: "독음", hunum: "훈음", "hunum-mc": "훈음 고르기", "hun-mc": "훈 고르기", "eum-mc": "음 고르기", "meaning-mc": "한자 고르기", "word-mc": "한자어 찾기", antonym: "반의어", synonym: "유의어", homophone: "동음이의어", definition: "뜻풀이", idiom: "성어", yakja: "약자", write: "쓰기" };
      return '<div class="page-head"><h1>학습 통계</h1><p>' + HP.org().name + " " + g.label + " 기준</p></div>" +
        '<div class="stat-grid"><div class="stat"><div class="k">진도</div><div class="v">' + pct + '<small>%</small></div></div>' +
        '<div class="stat"><div class="k">외운 글자</div><div class="v">' + known.toLocaleString() + '<small>자</small></div></div>' +
        '<div class="stat"><div class="k">정답률</div><div class="v">' + rate + '<small>%</small></div></div>' +
        '<div class="stat"><div class="k">응시</div><div class="v">' + att.length + '<small>회</small></div></div></div>' +
        '<div class="card" style="margin-top:14px"><div class="tiny muted" style="margin-bottom:8px">배정한자 진도</div>' +
        '<div class="bars"><div class="row"><span class="k">외움</span><span class="track"><i style="width:' + pct + '%"></i></span><span class="v">' + pct + '%</span></div>' +
        '<div class="row"><span class="k">모르는 글자</span><span class="track"><i style="width:' + (sc.chars.length ? Math.round(unknown / sc.chars.length * 100) : 0) + '%;background:#c9b79a"></i></span><span class="v">' + unknown + '</span></div></div></div>' +
        (typeRows.length ? '<div class="card"><div class="tiny muted" style="margin-bottom:8px">유형별 정답률 (취약한 순)</div><div class="bars">' +
          typeRows.map(([k, v]) => '<div class="row"><span class="k">' + (TN[k] || k) + '</span><span class="track"><i style="width:' + Math.round(v.c / v.n * 100) + '%"></i></span><span class="v">' + Math.round(v.c / v.n * 100) + "%</span></div>").join("") + "</div></div>" : "") +
        (att.length ? '<div class="card"><div class="tiny muted" style="margin-bottom:6px">최근 응시</div>' + att.slice(-6).reverse().map(a =>
          '<div class="spread" style="padding:7px 0;border-bottom:1px dashed var(--line-2)"><span class="small">' + E(a.title) + '</span><span class="small" style="font-weight:800">' + a.correct + "/" + a.scored + "</span></div>").join("") + "</div>" : "");
    }
  };

  // ── 설정 ─────────────────────────────
  HP.routes.settings = {
    title: "설정",
    render() {
      const g = HP.grade();
      return '<div class="page-head"><h1>설정</h1><p>학습 환경과 자료 안내</p></div>' +
        '<div class="card"><div class="spread"><div><div class="tiny muted">현재 급수</div><div style="font-weight:800;font-size:16px">' + HP.org().name + " " + g.label + '</div></div><button class="btn ghost" style="padding:9px 14px" id="chg">변경</button></div></div>' +
        '<div class="card"><div class="tiny muted" style="margin-bottom:8px">배정한자 자료</div>' +
        '<div class="small" style="line-height:1.8">한국어문회 — 공개 급수배정 15개 급수 5,978자 (훈음·부수·획수)<br>대한검정회 — 공개 등급별 선정한자 8급~3급 1,000자 (훈음·예시단어)<br>대표 단어 4,742개<br><span class="tiny muted">대한검정회 준2급~사범은 공개 배정한자 자료 확보 후 추가합니다.</span></div></div>' +
        '<div class="card"><div class="tiny muted" style="margin-bottom:8px">기출문제</div>' +
        '<div class="small" style="line-height:1.8">한국어문회 공개 기출 제113·114회(8급·7급Ⅱ·7급·6급Ⅱ·6급·5급Ⅱ·5급)<br>대한검정회 공개 기출 제106회(6급)<br>' + HP.data.exams.length + '개 시험지 · ' + HP.data.exams.reduce((s, e) => s + e.total, 0).toLocaleString() + '문항<br><span class="tiny muted">기출문제의 저작권은 각 주관처(한국어문회·대한검정회)에 있으며, 개인 학습용으로만 수록했습니다.</span></div></div>' +
        '<div class="card"><div class="tiny muted" style="margin-bottom:8px">획순 자료</div><div class="small">hanzi-writer 오픈소스 획순 데이터(CDN)를 사용합니다. 자료가 없는 글자는 격자와 따라쓰기로 연습합니다.</div></div>' +
        '<div class="card"><div class="tiny muted" style="margin-bottom:8px">홈 화면에 앱처럼 설치하기</div>' +
        '<div class="small" style="line-height:1.8">아이폰·아이패드 <b>사파리</b>에서 이 페이지를 연 뒤 <b>공유 → 홈 화면에 추가</b>를 누르면 앱처럼 전체 화면으로 열립니다.<br>안드로이드 크롬은 오른쪽 위 ⋮ → <b>앱 설치</b>입니다. 설치하면 인터넷 없이도 열립니다.</div></div>' +
        '<button class="btn block ghost" id="reset" style="margin-top:14px;color:var(--red);border-color:rgba(181,56,47,.35)">학습 기록 초기화</button>' +
        '<p class="tiny muted" style="text-align:center;margin-top:18px">한자패스 v1.0 · 어문회·검정회 한자 시험대비</p>';
    },
    mount(r, view) {
      view.querySelector("#chg").addEventListener("click", HP.openGradePicker);
      view.querySelector("#reset").addEventListener("click", () => {
        if (confirm("학습 기록(외운 글자·북마크·오답·응시 기록)을 모두 지울까요?")) { HP.resetState(); HP.render(); HP.toast("기록을 초기화했습니다"); }
      });
    }
  };
})();
