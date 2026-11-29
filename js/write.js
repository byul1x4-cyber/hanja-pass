/* 한자패스 쓰기 — 획순 애니메이션(hanzi-writer) + 필기 캔버스 + 필기 인식 */
(function () {
  "use strict";
  const HP = (window.HP = window.HP || {});

  let hwPromise = null;
  HP.loadHanziWriter = function () {
    if (window.HanziWriter) return Promise.resolve(window.HanziWriter);
    if (hwPromise) return hwPromise;
    hwPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/hanzi-writer@3.5/dist/hanzi-writer.min.js";
      s.onload = () => resolve(window.HanziWriter);
      s.onerror = () => reject(new Error("획순 자료를 불러오지 못했습니다"));
      document.head.appendChild(s);
    });
    return hwPromise;
  };

  const DATA_BASE = "https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0.1/";
  const dataCache = new Map();
  HP.charData = function (char) {
    if (dataCache.has(char)) return dataCache.get(char);
    const p = fetch(DATA_BASE + encodeURIComponent(char) + ".json", { cache: "force-cache" })
      .then(r => { if (!r.ok) throw new Error("no-data"); return r.json(); })
      .catch(e => { dataCache.delete(char); throw e; });
    dataCache.set(char, p);
    return p;
  };
  HP.charDataLoader = function (char) { return HP.charData(char); };

  /* 획순 애니메이션 카드. 반환: {play, playStroke, stop, ok} */
  HP.strokePlayer = function (el, char, opts) {
    opts = opts || {};
    const api = { ok: false, play() {}, playStroke() {}, stop() {}, destroy() { el.innerHTML = ""; } };
    el.innerHTML = '<div style="font-family:var(--serif);font-size:' + (opts.fontSize || 120) + 'px;line-height:1;color:#241f18;display:flex;align-items:center;justify-content:center;height:100%;opacity:.55">' + HP.esc(char) + "</div>";
    HP.loadHanziWriter().then(HanziWriter => {
      el.innerHTML = "";
      const size = opts.size || el.clientWidth || 180;
      const writer = HanziWriter.create(el, char, {
        width: size, height: size, padding: 12,
        strokeColor: "#2a2620", radicalColor: "#b5382f",
        outlineColor: "rgba(160,130,80,.35)",
        showOutline: opts.showOutline !== false,
        strokeAnimationSpeed: opts.speed || 1.1,
        delayBetweenStrokes: opts.delay || 220,
        charDataLoader: HP.charDataLoader
      });
      api.ok = true;
      api.writer = writer;
      api.play = () => writer.animateCharacter();
      api.playStroke = i => writer.animateStroke(i);
      api.stop = () => writer.cancelQuiz && writer.cancelQuiz();
      if (opts.autoplay) setTimeout(() => { try { writer.animateCharacter(); } catch (e) {} }, 260);
    }).catch(() => { /* 폴백 유지 */ });
    return api;
  };

  /* ── 획 가이드 (획 윤곽선 + 획순 번호 + 방향 화살표) ───────── */
  let GUIDE_UID = 0;
  HP.writeGuide = function (host, char, opts) {
    opts = opts || {};
    const uid = "g" + (++GUIDE_UID);
    host.innerHTML = '<div class="gw-stage"><svg class="gw-outline"></svg><div class="gw-ink"></div><svg class="gw-num"></svg></div>';
    const stageEl = host.querySelector(".gw-stage");
    const outEl = host.querySelector(".gw-outline");
    const inkEl = host.querySelector(".gw-ink");
    const numEl = host.querySelector(".gw-num");
    let data = null, mode = opts.mode || "num", dead = false, playTimer = null, inkWriter = null;

    const api = {
      ready: false,
      setMode(m) { mode = m; applyMode(); },
      play() { play(); },
      resize() { build(); applyMode(); if (inkWriter && inkWriter.updateDimensions) { const b = glyphBox(); try { inkWriter.updateDimensions({ width: b.size, height: b.size }); } catch (e) {} } },
      destroy() { dead = true; if (playTimer) clearTimeout(playTimer); inkWriter = null; host.innerHTML = ""; }
    };

    function glyphBox() {
      const size = Math.max(40, host.clientWidth || opts.size || 300);
      const pad = opts.padding == null ? 4 : opts.padding;
      return { size, pad, scale: (size - 2 * pad) / 1024 };
    }

    function build() {
      if (!data) return;
      const { size, pad, scale } = glyphBox();
      const tf = "translate(" + pad + "," + (size - pad - 124 * scale) + ") scale(" + scale + "," + (-scale) + ")";
      outEl.setAttribute("viewBox", "0 0 " + size + " " + size);
      numEl.setAttribute("viewBox", "0 0 " + size + " " + size);
      const strokes = data.strokes || [];
      const medians = data.medians || [];
      let paths = "";
      strokes.forEach((d, i) => {
        paths += '<path d="' + d + '" fill="rgba(246,208,201,.92)" stroke="rgba(214,140,128,.95)" stroke-width="1.2" vector-effect="non-scaling-stroke"/>';
      });
      outEl.innerHTML = '<g transform="' + tf + '">' + paths + "</g>";

      // 번호 + 방향 화살표
      const r = Math.max(9, size * 0.042);
      const fs = Math.round(r * 1.3);
      const map = p => [pad + scale * p[0], size - pad - scale * (p[1] + 124)];
      let nums = "";
      const placed = [];
      medians.forEach((m, i) => {
        if (!m || !m.length) return;
        const a = map(m[0]);
        let tries = 0;
        while (tries++ < 8 && placed.some(p => Math.hypot(p[0] - a[0], p[1] - a[1]) < r * 1.9)) {
          a[0] += r * 1.9 * (tries % 2 ? 1 : -1);
          a[1] -= r * 0.7;
        }
        placed.push([a[0], a[1]]);
        nums += '<circle cx="' + a[0].toFixed(1) + '" cy="' + a[1].toFixed(1) + '" r="' + r.toFixed(1) + '" fill="#b5382f"/>' +
          '<text x="' + a[0].toFixed(1) + '" y="' + (a[1] + fs * 0.36).toFixed(1) + '" text-anchor="middle" font-size="' + fs + '" font-weight="800" fill="#fff" font-family="system-ui,-apple-system,sans-serif">' + (i + 1) + "</text>";
        if (m.length > 1) {
          const k = Math.max(1, Math.floor(m.length * 0.62));
          const p1 = map(m[Math.min(m.length - 1, k)]);
          const p0 = map(m[Math.max(0, k - 1)]);
          let dx = p1[0] - p0[0], dy = p1[1] - p0[1];
          const len = Math.hypot(dx, dy) || 1;
          dx /= len; dy /= len;
          const L = Math.max(13, size * 0.05);
          const ax = p1[0], ay = p1[1], bx = ax - dx * L, by = ay - dy * L, hw = L * 0.42;
          nums += '<line x1="' + bx.toFixed(1) + '" y1="' + by.toFixed(1) + '" x2="' + (ax - dx * 2).toFixed(1) + '" y2="' + (ay - dy * 2).toFixed(1) + '" stroke="#8f8b84" stroke-width="' + (size * 0.011).toFixed(1) + '" stroke-linecap="round"/>' +
            '<path d="M ' + ax.toFixed(1) + " " + ay.toFixed(1) + " L " + (bx - dy * hw).toFixed(1) + " " + (by + dx * hw).toFixed(1) + " L " + (bx + dy * hw).toFixed(1) + " " + (by - dx * hw).toFixed(1) + ' Z" fill="#8f8b84"/>';
        }
      });
      numEl.innerHTML = nums;
    }

    function applyMode() {
      numEl.style.display = mode === "num" ? "" : "none";
      const hide = mode === "none";
      outEl.style.display = hide ? "none" : "";
      stageEl.classList.toggle("gw-off", hide);
    }

    function play() {
      if (!data) { HP.toast("획순 자료를 불러오는 중입니다"); return; }
      if (mode === "none") { mode = "num"; applyMode(); }
      if (playTimer) clearTimeout(playTimer);
      const { size, pad } = glyphBox();
      HP.loadHanziWriter().then(HW => {
        if (dead) return;
        if (!inkWriter) {
          inkWriter = HW.create(inkEl, char, {
            width: size, height: size, padding: pad,
            showCharacter: false, showOutline: false,
            strokeColor: "#b5382f", radicalColor: "#b5382f",
            strokeAnimationSpeed: 1.5, delayBetweenStrokes: 120,
            charDataLoader: HP.charDataLoader
          });
        } else if (inkWriter.updateDimensions) {
          try { inkWriter.updateDimensions({ width: size, height: size }); } catch (e) {}
        }
        inkEl.style.opacity = "1";
        host.classList.add("playing");
        try { inkWriter.hideCharacter({ duration: 0 }); } catch (e) {}
        setTimeout(() => {
          if (dead) return;
          inkWriter.animateCharacter({
            onComplete: () => {
              playTimer = setTimeout(() => {
                if (dead) return;
                try { inkWriter.hideCharacter({ duration: 450 }); } catch (e) {}
                setTimeout(() => {
                  if (dead) return;
                  inkEl.style.opacity = "0";
                  host.classList.remove("playing");
                }, 460);
              }, 1100);
            }
          });
        }, 60);
      }).catch(() => { HP.toast("획순 재생을 불러오지 못했어요"); });
    }

    HP.charData(char).then(d => {
      if (dead) return;
      data = d;
      api.ready = true;
      build();
      applyMode();
    }).catch(() => { api.ready = false; });

    api.setMode(mode);
    api.applyMode = applyMode;
    return api;
  };

  /* ── 필기 캔버스 ─────────────────────────────────────────── */
  HP.pad = function (mount, opts) {
    opts = opts || {};
    const canvas = document.createElement("canvas");
    canvas.className = "pad-canvas";
    mount.appendChild(canvas);
    const ctx = canvas.getContext("2d");
    let strokes = [], cur = null, size = 0, dpr = Math.min(window.devicePixelRatio || 1, 3);

    function resize() {
      const rect = canvas.getBoundingClientRect();
      size = rect.width || 300;
      canvas.width = Math.round(size * dpr);
      canvas.height = Math.round(size * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      redraw();
    }
    function pos(e) {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    function redraw() {
      ctx.clearRect(0, 0, size, size);
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.strokeStyle = opts.color || "#2a2620";
      ctx.lineWidth = opts.width || Math.max(4, size / 48);
      strokes.forEach(st => {
        if (!st.length) return;
        ctx.beginPath();
        if (st.length === 1) {
          ctx.arc(st[0].x, st[0].y, ctx.lineWidth / 2.2, 0, Math.PI * 2); ctx.fillStyle = ctx.strokeStyle; ctx.fill();
          return;
        }
        ctx.moveTo(st[0].x, st[0].y);
        for (let i = 1; i < st.length; i++) {
          const p = st[i], q = st[i - 1];
          const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
          ctx.quadraticCurveTo(q.x, q.y, mx, my);
        }
        const last = st[st.length - 1];
        ctx.lineTo(last.x, last.y);
        ctx.stroke();
      });
    }
    function down(e) {
      if (e.button !== undefined && e.button > 0) return;
      e.preventDefault();
      canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
      cur = [pos(e)];
      strokes.push(cur);
      redraw();
    }
    function move(e) {
      if (!cur) return;
      e.preventDefault();
      cur.push(pos(e));
      redraw();
    }
    function up(e) {
      if (!cur) return;
      cur = null;
      if (opts.onDraw) opts.onDraw(strokes.length);
      if (opts.onStrokeEnd) opts.onStrokeEnd(strokes);
    }
    canvas.addEventListener("pointerdown", down, { passive: false });
    canvas.addEventListener("pointermove", move, { passive: false });
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("pointerleave", up);
    canvas.style.touchAction = "none";
    requestAnimationFrame(resize);
    window.addEventListener("resize", resize);
    return {
      canvas,
      clear() { strokes = []; redraw(); if (opts.onDraw) opts.onDraw(0); if (opts.onStrokeEnd) opts.onStrokeEnd(strokes); },
      undo() { strokes.pop(); redraw(); if (opts.onDraw) opts.onDraw(strokes.length); if (opts.onStrokeEnd) opts.onStrokeEnd(strokes); },
      isEmpty: () => strokes.length === 0,
      strokeCount: () => strokes.length,
      strokes: () => strokes.map(s => s.map(p => ({ x: p.x, y: p.y }))),
      redraw,
      destroy() { window.removeEventListener("resize", resize); }
    };
  };

  /* ── 필기 모양 매칭 ─────────────────────────────────────── */
  function bboxOfStrokeArrays(list, flip) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    list.forEach(st => st.forEach(p => {
      const x = p[0], y = p[1];
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
    }));
    if (!isFinite(x0)) return null;
    return { x0, y0, x1, y1, w: Math.max(1e-6, x1 - x0), h: Math.max(1e-6, y1 - y0) };
  }
  function normStrokes(list, flipY) {
    const bb = bboxOfStrokeArrays(list);
    if (!bb) return { strokes: [], bb: null };
    const sMax = Math.max(bb.w, bb.h);
    const out = list.map(st => st.map(p => {
      const nx = (p[0] - bb.x0) / sMax;
      let ny = (p[1] - bb.y0) / sMax;
      if (flipY) ny = (bb.h / sMax) - ny;
      return [nx, ny];
    }));
    return { strokes: out, bb };
  }
  function strokeCost(u, g) {
    const us = u[0], ue = u[u.length - 1], gs = g[0], ge = g[g.length - 1];
    const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const startD = Math.min(d(us, gs) + d(ue, ge), d(us, ge) + d(ue, gs)) / 1.414;
    const ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
    let da = Math.abs(ang(us, ue) - ang(gs, ge));
    if (da > Math.PI) da = 2 * Math.PI - da;
    if (da > Math.PI / 2) da = Math.PI - da;
    const angCost = da / (Math.PI / 2);
    const lu = Math.hypot(ue[0] - us[0], ue[1] - us[1]);
    const lg = Math.hypot(ge[0] - gs[0], ge[1] - gs[1]);
    const lenCost = Math.min(1, Math.abs(lu - lg) / Math.max(0.15, Math.max(lu, lg)));
    return startD * 0.55 + angCost * 0.3 + lenCost * 0.15;
  }
  function shapeScore(userStrokes, medians) {
    if (!userStrokes.length || !medians || !medians.length) return 0;
    const U = normStrokes(userStrokes.map(s => s.map(p => [p.x, p.y])), true);
    const G = normStrokes(medians.map(m => m.map(p => [p[0], p[1]])), false);
    if (!U.bb || !G.bb) return 0;
    const us = U.strokes, gs = G.strokes;
    const used = new Array(gs.length).fill(false);
    let total = 0, n = 0;
    us.forEach((u, i) => {
      let best = Infinity, bi = -1;
      gs.forEach((g, j) => {
        if (used[j]) return;
        const c = strokeCost(u, g);
        if (c < best) { best = c; bi = j; }
      });
      if (bi >= 0) { used[bi] = true; total += best + Math.min(0.25, Math.abs(i - bi) * 0.04); n++; }
      else { total += 0.8; n++; }
    });
    let score = n ? 1 - total / n : 0;
    const pen = used.filter(x => !x).length * 0.09; // 남는 획
    score -= pen;
    // 전체 비율(가로/세로) 어긋남 보정
    const arU = U.bb.w / U.bb.h, arG = G.bb.w / G.bb.h;
    score -= Math.min(0.18, Math.abs(Math.log(arU / arG)) * 0.12);
    return Math.max(0, Math.min(1, score));
  }

  HP.matchByStrokes = async function (strokes, limit) {
    const n = strokes.length;
    if (!n) return [];
    const org = HP.org();
    const inScope = new Set(HP.scope().chars.map(c => c.c));
    const pool = org.chars.filter(c => typeof c.s === "number" && Math.abs(c.s - n) <= 1);
    pool.sort((a, b) => (Math.abs(a.s - n) - Math.abs(b.s - n)) || ((inScope.has(b.c) ? 1 : 0) - (inScope.has(a.c) ? 1 : 0)));
    const cands = pool.slice(0, 72);
    const out = [];
    await Promise.all(cands.map(c => HP.charData(c.c).then(d => {
      out.push({ c, score: shapeScore(strokes, d.medians) });
    }).catch(() => {})));
    out.sort((a, b) => b.score - a.score);
    return out.slice(0, limit || 16);
  };
})();
