/* 한자패스 쓰기 — 획순 애니메이션(hanzi-writer) + 캔버스 필기 */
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

  HP.charDataLoader = function (char) {
    return new Promise((resolve, reject) => {
      fetch("https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0.1/" + encodeURIComponent(char) + ".json", { cache: "force-cache" })
        .then(r => { if (!r.ok) throw new Error("no data"); return r.json(); })
        .then(resolve).catch(reject);
    });
  };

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

  /* 필기 캔버스 */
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
      const p = pos(e);
      cur.push(p);
      redraw();
    }
    function up(e) {
      if (!cur) return;
      cur = null;
      if (opts.onDraw) opts.onDraw(strokes.length);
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
      clear() { strokes = []; redraw(); if (opts.onDraw) opts.onDraw(0); },
      undo() { strokes.pop(); redraw(); if (opts.onDraw) opts.onDraw(strokes.length); },
      isEmpty: () => strokes.length === 0,
      strokeCount: () => strokes.length,
      destroy() { window.removeEventListener("resize", resize); }
    };
  };
})();
