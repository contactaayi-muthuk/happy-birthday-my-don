/* 11 · Memory Gallery — "The Big Top".
   A first-person walk round a ring-shaped corridor. Every surface (floor, striped
   canopy, wall strips, framed photos) is a flat DOM plane given its own
   matrix3d under one CSS perspective, so no WebGL is needed and local photos
   in photos/ show even when the page is opened straight from the folder.
   Draw order is fixed by geometry (floor → outer wall → outer photos → pillar →
   pillar photos), which is always correct inside a ring, so no depth sorting.
   Scroll or drag walks; click a photo to glide to it; click again to open it. */
(() => {
  const sec = document.getElementById("gallery");
  const CFG = window.PHOTOS;
  if (!sec || !CFG) return;
  const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const SMALLQ = matchMedia("(max-width: 819px), (orientation: portrait) and (max-width: 1100px), (orientation: landscape) and (max-height: 500px)");
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const TAU = Math.PI * 2;

  /* ── Data ── */
  const N = CFG.count;
  const CATS = Object.keys(CFG.categories);
  const catOf = {}, chapOf = {};
  CATS.forEach((c, i) => CFG.categories[c].forEach((n) => { catOf[n] = c; chapOf[n] = i; }));
  for (let n = 1; n <= N; n++) if (!catOf[n]) { catOf[n] = CATS[CATS.length - 1]; chapOf[n] = CATS.length - 1; }
  const STORY = {
    "Childhood Memories": "Where the legend began: a curious little boy with a big smile, long summer afternoons and a heart already full of mischief.",
    "School & College Days": "Uniforms, exam fever, back-bench jokes and the friendships that started here and never ended.",
    "Family Moments": "The people who make every place feel like home: festivals, Sunday lunches and a brother who always shows up.",
    "Royal Enfield Diaries": "The thump of the Bullet, an open road and nowhere to be. Fifteen years of miles, and every one of them his.",
    "Travel Adventures": "Hills, highways, beaches and temple towns: places he went simply to see what was there.",
    "Animal Love": "Every street dog knows him and every pet trusts him. A gentle heart for the ones who can't say thank you.",
    "Thalaivar & Thala Moments": "First-day-first-show energy, whistles and goosebumps: a fan's devotion to Superstar and Thala.",
    "Lord Ayyappan & Spiritual Journey": "Mala, vratham and the climb to Sabarimala. Faith that keeps him grounded and grateful. Swamiye Saranam Ayyappa.",
    "Professional Milestones": "Hard work, steady hands and quiet wins: the milestones that built a career he can be proud of.",
    "Happy Moments": "Laughter caught mid-moment: the small, bright days that make forty years worth celebrating.",
  };
  const storyOf = (n) => STORY[catOf[n]] || "One more reason to smile: a moment from forty wonderful years.";
  const pad2 = (v) => String(v).padStart(2, "0");
  const POSTER = [["#C9392A", "#FFF6EC"], ["#E9B54A", "#2E120D"], ["#2E120D", "#F7C3AC"], ["#F1BBA8", "#2E120D"], ["#1F4E5F", "#FCEFE2"],
    ["#DC5139", "#FFF6EC"], ["#7A3B2E", "#FCEFE2"], ["#F7C3AC", "#2E120D"], ["#C99A3E", "#2E120D"], ["#3E2A20", "#E9B54A"]];

  /* ── Photos: photos/N.<ext>, with a show-bill poster until one exists ── */
  const cache = new Map();
  function resolve(n) {
    if (cache.has(n)) return cache.get(n);
    const p = new Promise((done) => {
      let i = 0;
      const next = () => {
        const list = CFG.candidates ? CFG.candidates(n) : CFG.exts.map((e) => `${CFG.folder}${n}.${e}`);
        if (i >= list.length) return done(null);
        const url = list[i++];
        const img = new Image();
        img.onload = () => done(url);
        img.onerror = next;
        img.src = url;
      };
      next();
    });
    cache.set(n, p);
    return p;
  }
  function poster(n) {
    const d = document.createElement("div");
    const [b, c] = POSTER[chapOf[n] % POSTER.length];
    d.className = "rg-poster";
    d.style.setProperty("--pb", b); d.style.setProperty("--pc", c);
    d.innerHTML = `<small>Chapter ${pad2(chapOf[n] + 1)} · Kumar 40</small><b>Nº<br>${n}</b><em>${catOf[n]}</em>`;
    return d;
  }
  function fill(box, n, small) {
    box.replaceChildren(poster(n));
    // the 3D walls use the small copies (smooth to move); pages and lists use the originals
    if (small && CFG.thumb) {
      const img = new Image();
      img.alt = `${catOf[n]}, memory ${n}`; img.decoding = "async"; img.draggable = false;
      img.onload = () => box.replaceChildren(img);
      img.onerror = () => fill(box, n, false);
      img.src = CFG.thumb(n);
      return;
    }
    resolve(n).then((url) => {
      if (!url) return;
      const img = new Image();
      img.alt = `${catOf[n]}, memory ${n}`; img.decoding = "async"; img.src = url; img.draggable = false;
      box.replaceChildren(img);
    });
  }

  /* ── Room geometry (metres; ring centre at the origin, y up) ── */
  const R = 18, RIN = 12.2, H = 6.2, PW = 1.36, PH = (1.36 * 763) / 567, PY = 1.95;
  const NO = 46, NI = N - NO; // 46 photos on the outer wall, the rest on the pillar
  const STEP = TAU / NO;
  const S = 100; // CSS px per metre in camera space
  const view = $("#rgView");
  const els = []; // { el, O, Rh, Dh, k, he, kind, n?, phi?, z }

  function plane(cls, wM, hM, k, O, Rh, Dh, kind, extra) {
    const el = document.createElement("div");
    el.className = "rg-e " + cls;
    const w = Math.round(wM * k), h = Math.round(hM * k);
    Object.assign(el.style, { width: w + "px", height: h + "px", marginLeft: -w / 2 + "px", marginTop: -h / 2 + "px" });
    view.appendChild(el);
    const o = { el, O, Rh, Dh, k: w / wM, he: Math.max(wM, hM) / 2, hw: wM / 2, kind, f: -1, on: true, ...extra };
    els.push(o);
    return o;
  }
  // floor + canopy discs
  plane("rg-floor", 2 * R, 2 * R, 1000 / (2 * R), [0, 0, 0], [1, 0, 0], [0, 0, 1], "flat", { z: 1 });
  plane("rg-ceil", 2 * R, 2 * R, 1000 / (2 * R), [0, H, 0], [-1, 0, 0], [0, 0, 1], "flat", { z: 1 });
  // outer wall strips, seen from inside
  const SEG_O = 96, SEG_I = 72;
  for (let i = 0; i < SEG_O; i++) {
    const a = ((i + 0.5) * TAU) / SEG_O, rc = R * Math.cos(Math.PI / SEG_O);
    const cw = 2 * R * Math.sin(Math.PI / SEG_O) * 1.03;
    plane("rg-wo", cw, H, 40, [rc * Math.cos(a), H / 2, rc * Math.sin(a)], [-Math.sin(a), 0, Math.cos(a)], [0, -1, 0], "outer", { z: 2 });
  }
  // inner pillar strips, seen from outside
  for (let i = 0; i < SEG_I; i++) {
    const a = ((i + 0.5) * TAU) / SEG_I, rc = RIN * Math.cos(Math.PI / SEG_I);
    const cw = 2 * RIN * Math.sin(Math.PI / SEG_I) * 1.03;
    plane("rg-wi", cw, H, 40, [rc * Math.cos(a), H / 2, rc * Math.sin(a)], [Math.sin(a), 0, -Math.cos(a)], [0, -1, 0], "inner", { z: 200, phi: a });
  }
  // framed photos: walking forward means the angle decreases, so number them that way
  const prints = [];
  function printGroup(n, phi, outer) {
    const rad = outer ? R - 0.02 : RIN + 0.02;
    const Rh = outer ? [-Math.sin(phi), 0, Math.cos(phi)] : [Math.sin(phi), 0, -Math.cos(phi)];
    const o = plane("rg-pr", 2.856, 3.2, 200, [rad * Math.cos(phi), 2.0, rad * Math.sin(phi)], Rh, [0, -1, 0], outer ? "oprint" : "iprint", { n, phi, outer, z: outer ? 10 : 210 });
    o.el.innerHTML = `<div class="rg-halo"></div><div class="rg-shadow"></div>` +
      `<div class="rg-frame" data-n="${n}"><div class="rg-photo"></div></div>` +
      `<div class="rg-label"><b>${catOf[n]}</b><i>Memory Nº ${n}</i><small>1986 — 2026 · K. KUMAR</small></div>`;
    o.frame = o.el.querySelector(".rg-frame");
    fill(o.el.querySelector(".rg-photo"), n, true);
    prints[n] = o;
  }
  for (let s = 0; s < NO; s++) printGroup(s + 1, -s * STEP, true);
  for (let k = 0; k < NI; k++) printGroup(NO + 1 + k, (-(k + 0.5) * TAU) / NI, false);

  /* ── Camera ── */
  let W = 1, Hh = 1, P = 846, tanH = 1, small = false, portrait = false, D = 0.14;
  const WALK = () => (portrait && small ? { r: 15.4, yaw: -0.42, y: 1.9, pitch: -0.1 } : { r: 15.6, yaw: -0.3, y: 1.92, pitch: -0.12 });
  function focusPose(o, th) {
    const far = portrait && small;
    return o.outer
      ? { th, r: R - (far ? 5.2 : 4.26), yaw: Math.PI / 2, y: PY - (far ? 1.05 : 0.52), pitch: 0 }
      : { th, r: RIN + (far ? 5.2 : 4.26), yaw: -Math.PI / 2, y: PY - (far ? 1.05 : 0.52), pitch: 0 };
  }
  const walkPose = (th) => ({ th, ...WALK() });

  const cam = { C: [0, 0, 0], f: [0, 0, -1], r: [1, 0, 0], d: [0, -1, 0], b: [0, 0, 1] };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function setCam(p) {
    const ct = Math.cos(p.th), st = Math.sin(p.th);
    cam.C = [p.r * ct, p.y, p.r * st];
    const T = [st, 0, -ct], Nn = [ct, 0, st];
    const cy = Math.cos(p.yaw), sy = Math.sin(p.yaw);
    let f = [cy * T[0] + sy * Nn[0], p.pitch, cy * T[2] + sy * Nn[2]];
    const fl = Math.hypot(...f); f = f.map((v) => v / fl);
    // right = f × up
    let r = [-f[2], 0, f[0]];
    const rl = Math.hypot(...r); r = r.map((v) => v / rl);
    // up = r × f ; down = -up
    const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    cam.f = f; cam.r = r; cam.d = u.map((v) => -v); cam.b = f.map((v) => -v);
  }
  function project(p) {
    const q = [p[0] - cam.C[0], p[1] - cam.C[1], p[2] - cam.C[2]];
    const z = dot(cam.f, q);
    return z > 0.05 ? { x: W / 2 + (P * dot(cam.r, q)) / z, y: Hh / 2 + (P * dot(cam.d, q)) / z } : null;
  }
  const fx = (v) => (Math.abs(v) < 1e-9 ? 0 : +v.toFixed(5));
  function segDist(cx, cz, ox, oz) {
    const dx = ox - cx, dz = oz - cz, L = dx * dx + dz * dz;
    const t = clamp(-(cx * dx + cz * dz) / L, 0, 1);
    return Math.hypot(cx + t * dx, cz + t * dz);
  }
  function render() {
    const { C, f, r, d, b } = cam;
    for (const o of els) {
      const q = [o.O[0] - C[0], o.O[1] - C[1], o.O[2] - C[2]];
      let vis = true;
      if (o.kind !== "flat") {
        const dc = dot(f, q), lat = Math.abs(dot(r, q));
        if (dc < -o.he) vis = false;
        else if (lat - o.hw > (Math.max(dc, 0) + o.hw) * tanH * 1.08 + 0.3) vis = false;
        else if (o.kind === "inner" || o.kind === "iprint") {
          // pillar faces outward: hide the strips/photos that face away
          if ((C[0] - o.O[0]) * Math.cos(o.phi) + (C[2] - o.O[2]) * Math.sin(o.phi) <= 0) vis = false;
        } else if (segDist(C[0], C[2], o.O[0], o.O[2]) < RIN - (o.kind === "oprint" ? 1.0 : 0.62)) vis = false; // behind the pillar
      }
      if (vis !== o.on) { o.on = vis; o.el.classList.toggle("off", !vis); }
      if (!vis) continue;
      const s = S / o.k, R_ = o.Rh, D_ = o.Dh;
      const c1 = [s * dot(r, R_), s * dot(d, R_), s * dot(b, R_)];
      const c2 = [s * dot(r, D_), s * dot(d, D_), s * dot(b, D_)];
      const c3 = [c1[1] * c2[2] - c1[2] * c2[1], c1[2] * c2[0] - c1[0] * c2[2], c1[0] * c2[1] - c1[1] * c2[0]].map((v) => v / s);
      const t = [S * dot(r, q), S * dot(d, q), S * dot(b, q) + P];
      o.el.style.transform = `matrix3d(${fx(c1[0])},${fx(c1[1])},${fx(c1[2])},0,${fx(c2[0])},${fx(c2[1])},${fx(c2[2])},0,${fx(c3[0])},${fx(c3[1])},${fx(c3[2])},0,${fx(t[0])},${fx(t[1])},${fx(t[2])},1)`;
      if (o.kind !== "flat") {
        const dist = Math.hypot(...q);
        const fog = Math.round(clamp((dist - 10) / 36, 0, 1) * 40) / 40;
        if (fog !== o.f) { o.f = fog; o.el.style.setProperty("--f", fog); }
        const z = o.kind === "oprint" || o.kind === "iprint" ? o.z + 60 - Math.round(dist) : o.z;
        if (z !== o.zz) { o.zz = z; o.el.style.zIndex = z; }
      } else if (o.zz !== o.z) { o.zz = o.z; o.el.style.zIndex = o.z; }
    }
    // a cream haze where the passage curves out of sight
    const far = project([15.2 * Math.cos(pose.th - 1.05), 1.9, 15.2 * Math.sin(pose.th - 1.05)]);
    if (far) { haze.style.setProperty("--hx", clamp((far.x / W) * 100, -20, 120) + "%"); haze.style.setProperty("--hy", clamp((far.y / Hh) * 100, 0, 100) + "%"); haze.style.opacity = mode === "walk" ? 1 : 0; }
    else haze.style.opacity = 0;
  }

  /* ── Layout ── */
  const haze = $("#rgHaze"), veil = $("#rgVeil"), ui = $("#rgUi"), sticky = $(".rg-sticky", sec);
  function layout() {
    W = sticky.clientWidth || innerWidth; Hh = sticky.clientHeight || innerHeight;
    const fov = ((W >= Hh ? 56 : 70) * Math.PI) / 180;
    P = Hh / 2 / Math.tan(fov / 2);
    tanH = W / 2 / P;
    small = SMALLQ.matches; portrait = Hh > W;
    D = 0.14 + (portrait && small ? 0.9 * STEP : 0);
    view.style.setProperty("--P", P.toFixed(2) + "px");
    placeEnter();
    dirty = true;
  }
  const h1 = $("#rgH1"), enterM = $(".rg-enter-m", sec), row = $(".rg-row", sec);
  function placeEnter() {
    if (SMALLQ.matches) return enterM.style.removeProperty("--enter-x");
    const u = Math.min(innerWidth / 1440, innerHeight / 900);
    enterM.style.setProperty("--enter-x", h1.getBoundingClientRect().right - row.getBoundingClientRect().left + 26 * u + "px");
  }

  /* ── State: walking, gliding, focused ── */
  const SPAN = TAU * (1 - 1 / NO);
  let manual = 0, th = 0.14, mode = "walk", glide = null, focused = null, focusScroll = 0, dirty = true;
  let pose = walkPose(th), intro = null;
  const progress = () => {
    const rc = sec.getBoundingClientRect();
    return clamp(-rc.top / Math.max(1, rc.height - innerHeight), 0, 1);
  };
  const base = () => D - progress() * SPAN;
  const target = () => base() + manual;

  const E4 = (t) => 1 - Math.pow(1 - t, 4), E2 = (t) => 1 - Math.pow(1 - t, 2), E3 = (t) => 1 - Math.pow(1 - t, 3);
  function startGlide(to, then) {
    glide = { from: { ...pose }, to, t0: performance.now(), dur: REDUCED ? 0 : 950, then };
    mode = "glide";
  }
  function focusOn(o) {
    if (!o) return;
    // the same photo's angle, taken the short way round from where we stand
    const phi = o.phi + TAU * Math.round((pose.th - o.phi) / TAU);
    focused = o; focusScroll = scrollY;
    sec.classList.add("focus");
    setHint(true);
    startGlide(focusPose(o, phi), () => { mode = "focus"; if (small) showPillOn(o); });
  }
  function stepBack() {
    if (!focused) return;
    const wt = pose.th + D;
    manual = wt - base();
    focused = null; hidePill();
    sec.classList.remove("focus");
    setHint(false);
    startGlide(walkPose(wt), () => { mode = "walk"; th = wt; });
  }

  /* ── Frame loop (only while the section is near the screen) ── */
  let running = false, last = 0;
  function loop(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    let next;
    if (mode === "walk") {
      const tg = target();
      th = REDUCED ? tg : th + (tg - th) * (1 - Math.exp(-dt / 0.36));
      next = walkPose(th);
    } else if (mode === "glide") {
      const t = glide.dur ? clamp((now - glide.t0) / glide.dur, 0, 1) : 1;
      const a = glide.from, z = glide.to, l = (k, e) => a[k] + (z[k] - a[k]) * e;
      next = { th: l("th", E4(t)), yaw: l("yaw", E2(t)), r: l("r", E3(t)), y: l("y", E3(t)), pitch: l("pitch", E3(t)) };
      if (t >= 1) { const g = glide; glide = null; g.then(); }
    } else next = { ...pose };
    if (intro) {
      const t = REDUCED ? 1 : clamp((now - intro) / 1400, 0, 1);
      const e = t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
      next.th += 0.16 * (1 - e); next.r -= 0.35 * (1 - e);
      if (t >= 1) intro = null;
    }
    const moved = ["th", "r", "yaw", "y", "pitch"].some((k) => Math.abs(next[k] - pose[k]) > 1e-6);
    pose = next;
    if (moved || dirty) { setCam(pose); render(); dirty = false; updateNow(); }
    requestAnimationFrame(loop);
  }
  new IntersectionObserver((es) => es.forEach((e) => {
    // off screen, the whole 3D room is removed from rendering so its ~240 GPU layers are freed
    // (otherwise they linger and the browser starts dropping layers in the sections below)
    view.style.display = e.isIntersecting ? "" : "none";
    if (e.isIntersecting && !running) { running = true; last = performance.now(); layout(); dirty = true; requestAnimationFrame(loop); }
    else if (!e.isIntersecting) running = false;
  }), { rootMargin: "200px 0px" }).observe(sec);
  addEventListener("resize", () => { layout(); });
  document.fonts?.ready.then(() => { placeEnter(); });

  /* ── "You are walking past …" ── */
  const nowEl = $("#rgNow");
  let nowCat = "";
  function updateNow() {
    const s = ((Math.round((D - pose.th) / STEP) % NO) + NO) % NO;
    const n = focused ? focused.n : s + 1;
    if (catOf[n] !== nowCat) { nowCat = catOf[n]; nowEl.textContent = nowCat; }
  }

  /* ── Hint text: walking ↔ focused ── */
  const hintLs = $$("#rgHint .rg-l");
  function setHint(f) {
    hintLs.forEach((l, i) => {
      const txt = f ? l.dataset.b : l.dataset.a;
      if (l.textContent === txt) return;
      l.textContent = txt;
      if (!REDUCED) l.animate([{ transform: "translateY(105%)" }, { transform: "none" }], { duration: 600, delay: i * 60, easing: "cubic-bezier(.2,.7,.2,1)", fill: "backwards" });
    });
  }

  /* ── Pointer: drag to walk, click to glide / open ── */
  const pill = $("#rgPill");
  let down = null;
  view.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    down = { x: e.clientX, y: e.clientY, m: manual, drag: false, id: e.pointerId, frame: e.target.closest(".rg-frame") };
  });
  addEventListener("pointermove", (e) => {
    if (down && down.id === e.pointerId) {
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (!down.drag && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) {
        down.drag = true;
        if (focused) { stepBack(); down.m = manual; }
        view.classList.add("drag");
        try { view.setPointerCapture(e.pointerId); } catch (_) {}
      }
      if (down.drag) {
        if (mode !== "walk") return;
        manual = down.m + dx * (small ? 0.0042 : 0.0022);
      }
      return;
    }
    if (e.pointerType !== "mouse") return;
    const fr = e.target.closest && e.target.closest("#rgView .rg-frame");
    view.classList.toggle("over", !!fr);
    if (mode === "focus" && focused && fr === focused.frame) { pill.style.left = e.clientX + "px"; pill.style.top = e.clientY + "px"; pill.classList.add("on"); }
    else if (!small) pill.classList.remove("on");
  });
  addEventListener("pointerup", (e) => {
    if (!down || down.id !== e.pointerId) return;
    const d = down; down = null;
    view.classList.remove("drag");
    if (d.drag) return;
    const o = d.frame ? prints[+d.frame.dataset.n] : null;
    if (o) {
      if (focused === o && mode === "focus") openPage(o.n, o.frame.getBoundingClientRect());
      else if (focused !== o) focusOn(o);
    } else if (focused) stepBack();
  });
  addEventListener("pointercancel", () => { down = null; view.classList.remove("drag"); });
  function showPillOn(o) {
    const rc = o.frame.getBoundingClientRect();
    pill.style.left = rc.left + rc.width / 2 + "px"; pill.style.top = rc.top + rc.height * 0.55 + "px";
    pill.classList.add("on");
  }
  function hidePill() { pill.classList.remove("on"); }

  // scrolling while looking at a photo steps back into the passage
  addEventListener("scroll", () => {
    if (focused && Math.abs(scrollY - focusScroll) > 8) stepBack();
    if (small && pill.classList.contains("on") && !focused) hidePill();
  }, { passive: true });

  /* ── Arrows and keys ── */
  function stepWalk(dir) {
    if (focused) {
      // in focus, the arrows move to the neighbouring photo on the same wall
      const list = prints.filter((o) => o && o.outer === focused.outer);
      const i = list.indexOf(focused);
      return focusOn(list[(i + dir + list.length) % list.length]);
    }
    const tg = target();
    const nt = (Math.round((tg - D) / STEP) - dir) * STEP + D;
    manual += nt - tg;
  }
  $("#rgPrev").addEventListener("click", () => stepWalk(-1));
  $("#rgNext").addEventListener("click", () => stepWalk(1));
  const inView = () => { const rc = sec.getBoundingClientRect(); return rc.top <= 1 && rc.bottom >= innerHeight - 1; };
  addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (drawer.classList.contains("on")) return closeDrawer();
      if (!page.hidden) return closeOverlays(true);
      if (!list.hidden) return closeOverlays(false);
      if (focused) return stepBack();
      return;
    }
    if (!page.hidden || !list.hidden || !inView() || /input|textarea/i.test(document.activeElement?.tagName || "")) return;
    if (e.key === "ArrowRight") { e.preventDefault(); stepWalk(1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); stepWalk(-1); }
  });

  /* ── Opening animation (replays each time you come back) ── */
  const lines = [...hintLs, ...$$(".rg-cap .rg-l", sec)];
  const topKids = [...$(".rg-top", sec).children];
  let introAnims = [], introDone = false;
  function preIntro() {
    introAnims.forEach((a) => a.cancel()); introAnims = [];
    introDone = false;
    if (REDUCED) return;
    veil.style.opacity = 1;
    lines.forEach((l) => (l.style.transform = "translateY(105%)"));
    topKids.forEach((k) => (k.style.opacity = 0));
  }
  function runIntro() {
    if (introDone) return;
    introDone = true;
    if (REDUCED) { veil.style.opacity = 0; return; }
    intro = performance.now();
    if (!running) { running = true; last = performance.now(); requestAnimationFrame(loop); }
    const ease = "cubic-bezier(.2,.7,.2,1)";
    introAnims.push(veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, easing: "ease-out", fill: "forwards" }));
    veil.style.opacity = 0;
    lines.forEach((l, i) => {
      l.style.transform = "";
      introAnims.push(l.animate([{ transform: "translateY(105%)" }, { transform: "none" }], { duration: 1000, delay: 250 + i * 60, easing: ease, fill: "backwards" }));
    });
    topKids.forEach((k, i) => {
      k.style.opacity = "";
      introAnims.push(k.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1000, delay: 250 + (lines.length + i) * 60, easing: ease, fill: "backwards" }));
    });
  }
  preIntro();
  new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) document.fonts ? document.fonts.ready.then(runIntro) : runIntro();
  }), { rootMargin: "0px 0px -40% 0px" }).observe(sec);
  new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting && introDone) { if (focused) { focused = null; mode = "walk"; glide = null; sec.classList.remove("focus"); setHint(false); hidePill(); } preIntro(); }
  })).observe(sec);

  /* ══ Overlays: photo page, list, favourites drawer ══ */
  const page = $("#rgPage"), list = $("#rgList"), drawer = $("#rgDrawer"), scrim = $("#rgScrim");
  const imgBox = $("#rgpImg");
  let pageN = 0, lastN = 0;
  const opts = { frame: "gold", tone: "orig", fit: "fill" };

  function lock(on) { document.documentElement.classList.toggle("rg-lock", on); }
  function showOverlay(el) {
    el.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("on")));
    lock(true);
    ui.style.opacity = 0;
  }
  function hideOverlay(el) {
    if (el.hidden) return;
    el.classList.remove("on");
    setTimeout(() => { if (!el.classList.contains("on")) el.hidden = true; }, REDUCED ? 0 : 300);
  }
  function closeOverlays(backToPhoto) {
    const n = pageN || lastN;
    const wasOpen = !page.hidden || !list.hidden;
    hideOverlay(page); hideOverlay(list);
    pageN = 0;
    lock(false);
    ui.style.opacity = "";
    // back in the room, glide up to the photo you were looking at
    if (wasOpen && backToPhoto && n && prints[n]) { setTimeout(() => { if (!focused || focused.n !== n) focusOn(prints[n]); }, REDUCED ? 0 : 120); }
  }

  function card(n, cls = "") {
    const b = document.createElement("button");
    b.type = "button"; b.className = "rg-card " + cls; b.dataset.n = n;
    b.innerHTML = `<div class="rg-thumb"></div><b>Memory Nº ${n}</b><i>${catOf[n]}</i><small>Nº ${n} / ${N}</small>`;
    fill(b.firstChild, n);
    return b;
  }
  function applyOpts() {
    imgBox.className = `rgp-img fr-${opts.frame} tone-${opts.tone} fit-${opts.fit}`;
    $$(".rgp-opt", page).forEach((g) => {
      const v = opts[g.dataset.opt];
      $$("button", g).forEach((b) => b.classList.toggle("on", b.dataset.v === v));
      $(".rgp-lab span", g).textContent = $(`button[data-v="${v}"]`, g).textContent.trim();
    });
  }
  function fillPage(n) {
    pageN = lastN = n;
    fill(imgBox, n);
    $("#rgpTitle").textContent = `Memory Nº ${n}`;
    $("#rgpCat").textContent = catOf[n];
    $("#rgpDesc").textContent = storyOf(n);
    $("#rgpStory").textContent = `${storyOf(n)} This is memory ${n} of ${N}, from chapter ${chapOf[n] + 1}: ${catOf[n]}.`;
    $("#rgpChap").textContent = `Chapter ${pad2(chapOf[n] + 1)} / ${pad2(CATS.length)}`;
    $("#rgpIdx").textContent = `${n}/${N}`;
    $("#rgpNum").textContent = n;
    const chap = CFG.categories[catOf[n]] || [n];
    const i = Math.max(0, chap.indexOf(n));
    const more = [0, 1, 2, 3].map((k) => chap[(i + k) % chap.length]).filter((v, k, a) => a.indexOf(v) === k);
    $("#rgpMore").replaceChildren(...more.map((m) => card(m)));
    syncFav();
    applyOpts();
  }
  function openPage(n, fromRect) {
    hidePill();
    fillPage(n);
    page.classList.add("pre");
    page.scrollTop = 0;
    showOverlay(page);
    const to = imgBox.getBoundingClientRect();
    if (fromRect && !REDUCED && to.width) {
      imgBox.classList.add("hide-real");
      const fl = document.createElement("div");
      fl.className = "rgp-img";
      Object.assign(fl.style, { position: "fixed", left: to.left + "px", top: to.top + "px", width: to.width + "px", height: to.height + "px", zIndex: 958, margin: 0, transformOrigin: "0 0", boxShadow: "none" });
      fill(fl, n);
      document.body.appendChild(fl);
      const sx = fromRect.width / to.width, sy = fromRect.height / to.height;
      fl.animate([
        { transform: `translate(${fromRect.left - to.left}px, ${fromRect.top - to.top}px) scale(${sx}, ${sy})` },
        { transform: "none" },
      ], { duration: 300, easing: "cubic-bezier(.25,.75,.25,1)" }).finished.then(() => { fl.remove(); imgBox.classList.remove("hide-real"); applyOpts(); });
    }
    setTimeout(() => page.classList.remove("pre"), REDUCED ? 0 : 1000);
  }
  function swapPage(n) {
    fillPage(n);
    if (!REDUCED) imgBox.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 350, easing: "cubic-bezier(.2,.7,.2,1)" });
  }
  $("#rgpPrev").addEventListener("click", () => swapPage(((pageN - 2 + N) % N) + 1));
  $("#rgpNext").addEventListener("click", () => swapPage((pageN % N) + 1));
  $("#rgpRoom").addEventListener("click", () => closeOverlays(true));
  $$(".rgp-opt", page).forEach((g) => g.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-v]");
    if (!b) return;
    opts[g.dataset.opt] = b.dataset.v;
    applyOpts();
  }));
  $$(".rgp-ai", page).forEach((ai) => {
    const body = $(".rgp-ab", ai);
    $("button", ai).addEventListener("click", () => {
      const open = !ai.classList.contains("open");
      ai.classList.toggle("open", open);
      body.style.height = open ? body.scrollHeight + "px" : "0px";
    });
  });
  $("#rgpMore").addEventListener("click", (e) => {
    const c = e.target.closest(".rg-card");
    if (!c) return;
    const rc = $(".rg-thumb", c).getBoundingClientRect();
    page.scrollTo({ top: 0, behavior: REDUCED ? "auto" : "smooth" });
    setTimeout(() => openPage(+c.dataset.n, $(".rg-thumb", c).getBoundingClientRect()), REDUCED ? 0 : 380);
    void rc;
  });

  // list view: every memory, filterable by chapter
  const grid = $("#rgListGrid"), chips = $("#rgListChips");
  let listBuilt = false;
  function buildList() {
    if (listBuilt) return;
    listBuilt = true;
    for (let n = 1; n <= N; n++) grid.appendChild(card(n));
    ["All", ...CATS].forEach((c, i) => {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = c; b.classList.toggle("on", i === 0);
      b.addEventListener("click", () => {
        $$("button", chips).forEach((o) => o.classList.toggle("on", o === b));
        $$(".rg-card", grid).forEach((k) => k.classList.toggle("hide", c !== "All" && catOf[+k.dataset.n] !== c));
      });
      chips.appendChild(b);
    });
  }
  function openList() {
    buildList();
    if (focused) stepBack();
    hideOverlay(page); pageN = 0;
    list.scrollTop = 0;
    showOverlay(list);
  }
  grid.addEventListener("click", (e) => {
    const c = e.target.closest(".rg-card");
    if (c) openPage(+c.dataset.n, $(".rg-thumb", c).getBoundingClientRect());
  });

  // favourites (the gallery's "bag"), kept in this browser
  const FKEY = "kumar40-favs";
  let favs = [];
  try { favs = JSON.parse(localStorage.getItem(FKEY) || "[]").filter((n) => n >= 1 && n <= N); } catch (_) {}
  const saveFavs = () => { try { localStorage.setItem(FKEY, JSON.stringify(favs)); } catch (_) {} };
  const items = $("#rgdItems");
  function renderDrawer(fresh) {
    items.replaceChildren();
    if (!favs.length) { items.innerHTML = `<p class="rgd-empty">No favourites yet.<br>Tap ♥ on a memory to keep it here.</p>`; }
    favs.forEach((n) => {
      const it = document.createElement("div");
      it.className = "rgd-it"; it.dataset.n = n;
      it.innerHTML = `<span class="rg-thumb"></span><div><b>Memory Nº ${n}</b><i>${catOf[n]}</i><small>Chapter ${pad2(chapOf[n] + 1)}</small></div>` +
        `<button type="button" class="rgd-rm" aria-label="Remove memory ${n}"><svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13" /></svg></button>`;
      fill(it.firstChild, n);
      if (n === fresh && !REDUCED) { it.style.animationDelay = ".75s"; }
      items.appendChild(it);
    });
    const c = favs.length;
    $("#rgdCount").textContent = `${c} ${c === 1 ? "memory" : "memories"}`;
    $$(".rg-badge").forEach((b) => { b.hidden = !c; b.textContent = c; });
  }
  function syncFav() {
    const on = favs.includes(pageN);
    const add = $("#rgpAdd");
    add.classList.toggle("on", on);
    add.textContent = on ? "♥ In your favourites" : "♥ Add to favourites";
    $("#rgpFavIco").classList.toggle("on", on);
  }
  function openDrawer() { drawer.classList.add("on"); drawer.setAttribute("aria-hidden", "false"); scrim.hidden = false; }
  function closeDrawer() { drawer.classList.remove("on"); drawer.setAttribute("aria-hidden", "true"); scrim.hidden = true; }
  function addFav(n) {
    if (!favs.includes(n)) { favs.push(n); saveFavs(); renderDrawer(n); }
    syncFav();
    openDrawer();
  }
  $("#rgpAdd").addEventListener("click", () => addFav(pageN));
  $("#rgpFavIco").addEventListener("click", () => {
    if (favs.includes(pageN)) { favs = favs.filter((v) => v !== pageN); saveFavs(); renderDrawer(); syncFav(); }
    else addFav(pageN);
  });
  items.addEventListener("click", (e) => {
    const it = e.target.closest(".rgd-it");
    if (!it) return;
    const n = +it.dataset.n;
    if (e.target.closest(".rgd-rm")) { favs = favs.filter((v) => v !== n); saveFavs(); renderDrawer(); if (pageN) syncFav(); return; }
    if (e.target.closest(".rg-thumb")) { closeDrawer(); openPage(n, $(".rg-thumb", it).getBoundingClientRect()); }
  });
  $("#rgdClose").addEventListener("click", closeDrawer);
  scrim.addEventListener("click", closeDrawer);
  $("#rgFavBtn").addEventListener("click", openDrawer);
  renderDrawer();

  // every [data-go] control: walk / list / fav / wishes
  document.addEventListener("click", (e) => {
    const g = e.target.closest("[data-go]");
    if (!g || !(sec.contains(g) || page.contains(g) || list.contains(g) || drawer.contains(g))) return;
    const go = g.dataset.go;
    if (g.tagName === "A") e.preventDefault();
    $$(".rg-toggle button").forEach((b) => b.classList.toggle("on", b.dataset.go === (go === "list" ? "list" : "walk")));
    if (go === "walk") { closeDrawer(); closeOverlays(true); }
    else if (go === "list") { closeDrawer(); openList(); }
    else if (go === "fav") openDrawer();
    else if (go === "wishes") {
      closeDrawer(); closeOverlays(false);
      setTimeout(() => (window.smoothTo ? window.smoothTo("#wishes") : document.getElementById("wishes")?.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth" })), 320);
    }
  });

  layout();
  setCam(pose); render();
  window.RingGallery = { focusOn: (n) => focusOn(prints[n]), openPage, openList, stepBack, get pose() { return pose; } };
})();
