/* About scene: a cinematic layered intro.
   Lacquer doors part → drone tilt over a rooftop pool → rainy harbour skyline split
   into parallax layers → giant "Kumar" rises letter by letter → the man in the coat
   rises at the railing, his head overlapping the word. One 7.4 s master clock. */
(() => {
  const sec = document.getElementById("about");
  if (!sec) return;
  const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const q = (s) => sec.querySelector(s);
  const qa = (s) => [...sec.querySelectorAll(s)];

  const CDN = "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/";
  const IMG = {
    doors: "hf_20261117_063048_97fd9a70-adbe-46bd-bfce-ec1004f6c7d8.png",
    aerial: "hf_20261117_063055_ee1debcd-d200-484f-b94f-fad6dcffd4eb.png",
    back: "hf_20261117_063251_24fbd7cc-00df-49ec-8fbf-d8a0349b1e98.png",
    mid: "hf_20261117_063252_b9f2fecf-9be0-485f-842f-3aa6bbc251f2.png",
    front: "hf_20261117_063151_7804d758-a2eb-4499-9b56-8f493edbb206.png",
  };
  const TILT = CDN + "hf_20261117_063355_a600befc-45d6-4a32-9db6-9d6565a89609.mp4";
  const RAIN = CDN + "hf_20261117_063703_04e54df7-2236-4dff-b95b-a9a34c1f78ec.mp4";
  const imgW = () => {
    const sw = Math.max(innerWidth, innerHeight * 16 / 9) * Math.min(devicePixelRatio || 1, 2);
    return Math.min(2688, Math.ceil((sw * 1.25) / 100) * 100);
  };
  const imgUrl = (f) => `https://images.higgs.ai/?default=1&output=webp&url=${encodeURIComponent(CDN + f)}&w=${imgW()}&q=85`;

  const stage = q(".sm-stage"), head = q(".sm-head"), word = q(".sm-word"), kicker = q(".sm-kicker");
  const letters = qa(".sm-word span");
  const back = q(".sm-back"), mid = q(".sm-mid"), front = q(".sm-front"), shade = q(".sm-shade");
  const opening = q(".sm-opening"), doorsBox = q(".sm-doors"), doorL = q(".sm-doors .l"), doorR = q(".sm-doors .r");
  const tilt = q(".sm-tilt"), rains = qa(".sm-rain");

  /* ── Geometry: cover-stage, viewport unit u, headline size + baseline ── */
  function layout() {
    const W = sec.clientWidth, H = sec.clientHeight;
    const sw = Math.max(W, (H * 16) / 9), sh = (sw * 9) / 16;
    const sl = (W - sw) / 2, st = (H - sh) / 2;
    Object.assign(stage.style, { width: sw + "px", height: sh + "px", left: sl + "px", top: st + "px" });
    sec.style.setProperty("--u", (W < 820 ? 1 : Math.min(W / 1440, H / 900)) + "px");

    word.style.fontSize = "100px";
    const wpe = word.getBoundingClientRect().width / 100 || 2.6;
    const portrait = H > 1.2 * W;
    const baseInStage = (portrait ? 0.362 : 0.43) * sh;
    const baseInSec = st + baseInStage;
    const navBottom = Math.max(40, 0.06 * H); // breathing room above the word (no nav here)
    const fs = Math.max(40, Math.min((0.625 * sw) / wpe, (0.92 * W) / wpe, (baseInSec - navBottom - 0.035 * H) / 0.88));
    word.style.fontSize = fs + "px";
    Object.assign(head.style, { left: -sl + "px", width: W + "px", top: baseInStage - 0.864 * fs + "px", height: fs + "px" });
    // kicker rests on the cap line, tucked above the lowercase letters after the K
    kicker.style.fontSize = 0.118 * fs + "px";
    kicker.style.top = (0.864 - 0.727 - 0.02) * fs - kicker.offsetHeight * 0.15 + "px";
    kicker.style.left = word.offsetLeft + letters[1].offsetLeft + 0.02 * fs + "px";
  }
  addEventListener("resize", layout);
  document.fonts?.ready.then(layout);
  layout();

  /* ── Loading (starts when the surprise is opened) ── */
  let loaded = false, ready = false;
  const pending = [];
  function loadImg(el, f) {
    return new Promise((res) => { el.onload = el.onerror = res; el.src = imgUrl(f); }).then(() => el);
  }
  function load() {
    if (loaded) return;
    loaded = true;
    const doorImg = new Image();
    pending.push(loadImg(doorImg, IMG.doors).then(() => {
      [doorL, doorR].forEach((d) => (d.style.backgroundImage = `url("${doorImg.src}")`));
    }));
    pending.push(loadImg(q(".sm-opening img"), IMG.aerial));
    pending.push(loadImg(q(".sm-back img"), IMG.back));
    pending.push(loadImg(q(".sm-mid img"), IMG.mid));
    pending.push(loadImg(q(".sm-front img"), IMG.front));
    if (!REDUCED) {
      tilt.src = TILT; tilt.load();
      pending.push(new Promise((res) => { tilt.addEventListener("canplaythrough", res, { once: true }); tilt.addEventListener("error", res, { once: true }); }));
      rains.forEach((v) => { v.src = RAIN; v.preload = "auto"; v.load(); });
    }
    Promise.all(pending).then(() => setTimeout(() => { ready = true; tryStart(); }, 120));
    if (REDUCED) finalState();
  }

  /* ── Master timeline (Web Animations, scrubbed by one rAF clock) ── */
  const T = 7400;
  // keys: [timeMs, cssProps, easingToNext]; padded so the animation holds its ends
  function track(el, keys) {
    const frames = keys.map(([t, props, easing]) => ({ ...props, offset: t / T, easing: easing || "linear" }));
    if (frames[0].offset > 0) frames.unshift({ ...frames[0], offset: 0, easing: "linear" });
    if (frames[frames.length - 1].offset < 1) frames.push({ ...frames[frames.length - 1], offset: 1 });
    const a = el.animate(frames, { duration: T, fill: "both" });
    a.pause();
    return a;
  }
  const EASE = "cubic-bezier(.2,.65,.3,1)";
  let anims = [];
  function buildTimeline() {
    anims = [
      track(doorL, [[20, { transform: "translateX(0)" }, "cubic-bezier(.1,.2,.8,1)"], [1130, { transform: "translateX(-101%)" }]]),
      track(doorR, [[20, { transform: "translateX(0)" }, "cubic-bezier(.4,.6,.9,1)"], [1240, { transform: "translateX(101%)" }]]),
      track(tilt, [[1190, { opacity: 0 }, "ease-in-out"], [1470, { opacity: 1 }]]),
      track(opening, [[2450, { opacity: 1 }, "cubic-bezier(.45,0,.55,1)"], [2950, { opacity: 0 }]]),
      track(kicker, [[2450, { opacity: 0, transform: "translateY(0.5em)" }, EASE], [3100, { opacity: 1, transform: "translateY(0)" }]]),
      ...letters.map((l, i) => track(l, [[2450 + i * 54, { opacity: 0, transform: "translateY(0.14em)" }, EASE], [2450 + i * 54 + 700, { opacity: 1, transform: "translateY(0)" }]])),
      track(shade, [[2900, { opacity: 0 }, "ease-in-out"], [3700, { opacity: 1 }]]),
      track(back, [[2900, { transform: "translateY(0)" }, "cubic-bezier(.45,0,.35,1)"], [4300, { transform: "translateY(-1.5%)" }]]),
      track(mid, [[2900, { transform: "translateY(0)" }, "cubic-bezier(.45,0,.3,1)"], [4300, { transform: "translateY(-4%)" }], [4600, { transform: "translateY(-4%)" }, "cubic-bezier(.45,0,.55,1)"], [6900, { transform: "translateY(0)" }]]),
      track(head, [[3000, { transform: "translateY(6%)" }, "cubic-bezier(.3,0,.4,1)"], [4800, { transform: "translateY(0)" }]]),
      track(front, [[3350, { transform: "translateY(66%)" }, "cubic-bezier(.2,.5,.2,1)"], [6000, { transform: "translateY(-2.5%)" }, "cubic-bezier(.45,0,.55,1)"], [7300, { transform: "translateY(0)" }]]),
    ];
  }

  let visible = false, started = false, t0 = 0, tiltStarted = false, tiltDone = false, rainOn = false, run = 0;
  function tryStart(force) {
    if (started || !visible || (!ready && !force)) return;
    started = true;
    if (REDUCED) return finalState();
    buildTimeline();
    t0 = performance.now();
    const myRun = ++run;
    requestAnimationFrame((now) => tick(now, myRun));
  }
  // back to closed doors, so the intro replays next time the scene comes into view
  function reset() {
    if (!started || REDUCED) return;
    started = false; run++;
    anims.forEach((a) => a.cancel()); anims = [];
    tiltStarted = tiltDone = rainOn = false;
    tilt.pause();
    try { tilt.playbackRate = 1; tilt.currentTime = 0; } catch (_) {}
    rains.forEach((v) => { v.pause(); v.classList.remove("on"); v.ontimeupdate = null; });
    active = 0;
    sec.classList.add("intro");
    opening.style.display = doorsBox.style.display = "";
  }
  function tick(now, myRun) {
    if (myRun !== run) return;
    const t = now - t0;
    const ct = Math.min(t, T);
    anims.forEach((a) => (a.currentTime = ct));

    // tilt clip: whole 5.04 s clip squeezed into 1.25 → 2.85 s
    const dur = tilt.duration || 5.04;
    if (t >= 1250 && !tiltStarted) { tiltStarted = true; tilt.currentTime = 0; tilt.play().catch(() => {}); }
    if (tiltStarted && !tiltDone) {
      const base = dur / 1.6;
      if (t < 2850) {
        const target = ((t - 1250) / 1600) * dur;
        const rate = base * Math.min(1.2, Math.max(0.85, 1 + (target - tilt.currentTime) * 0.8));
        try { tilt.playbackRate = rate; } catch (_) {}
      } else {
        tiltDone = true;
        tilt.pause();
        try { tilt.currentTime = Math.max(0, dur - 0.04); } catch (_) {}
      }
    }
    if (t >= 2400 && !rainOn) { rainOn = true; startRain(); }

    if (t < T) requestAnimationFrame((n) => tick(n, myRun));
    else finish();
  }
  function finish() {
    sec.classList.remove("intro");
    opening.style.display = doorsBox.style.display = "none";
  }
  function finalState() {
    sec.classList.remove("intro");
    opening.style.display = doorsBox.style.display = "none";
    [tilt, ...rains].forEach((v) => { v.removeAttribute("src"); v.load?.(); });
  }

  /* ── Rain loop: two copies crossfade, using only the first 3.6 s ── */
  const LOOP = 3.6, FADE = 0.75;
  let active = 0;
  function startRain() {
    const a = rains[0];
    a.currentTime = 0;
    a.play().catch(() => {});
    a.classList.add("on");
    rains.forEach((v, i) => (v.ontimeupdate = () => {
      if (i !== active || v.currentTime < LOOP - FADE) return;
      const nextI = 1 - active, next = rains[nextI];
      next.currentTime = 0;
      next.play().catch(() => {});
      next.classList.add("on");
      v.classList.remove("on");
      active = nextI;
      setTimeout(() => { if (active !== i) v.pause(); }, 800);
    }));
  }

  /* ── Start when the section is properly on screen ── */
  let failsafe = null;
  new IntersectionObserver((es) => es.forEach((e) => {
    // keep the rain running only while the scene can be seen
    if (!e.isIntersecting) { visible = false; clearTimeout(failsafe); failsafe = null; return reset(); }
    visible = e.intersectionRatio >= 0.55;
    if (!visible) return;
    if (!loaded) load();
    tryStart();
    if (!failsafe) failsafe = setTimeout(() => tryStart(true), 5000);
  }), { threshold: [0, 0.55] }).observe(sec);

  window.Summit = { load };
})();
