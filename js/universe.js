/* 04 · Kumar Universe
   A warm studio scene whose camera orbit is scrubbed by scroll (forward and backward),
   a giant fitted wordmark, and the ten passions arriving one card at a time. */
(() => {
  const sec = document.getElementById("universe");
  if (!sec) return;
  const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const phoneMQ = matchMedia("(max-width: 820px)");
  const $ = (s) => sec.querySelector(s);
  const $$ = (s) => [...sec.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const ioEase = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  const VIDEO = "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261107_145142_a39216fc-13cf-4ce3-baf8-d9bdbfd5f955.mp4";
  const CDN = "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/";
  const STILL_HERO = "hf_20261107_005547_8a9e6889-76aa-4688-81b5-4452d9afa4ad.png";
  const STILL_STORY = "hf_20261107_005547_a3e2027b-0bcb-455d-bef4-6c0c6d722cb1.png";
  const stillUrl = (f, w) => {
    w = w || Math.min(2048, Math.max(1024, Math.round((innerWidth * (devicePixelRatio || 1) * 1.05) / 64) * 64));
    return `https://images.higgs.ai/?default=1&output=webp&url=${encodeURIComponent(CDN + f)}&w=${w}&q=85`;
  };

  const stage = $("#nvStage"), story = $("#nvStory"), canvas = $("#nvCanvas"), ctx = canvas.getContext("2d");
  const word = $(".nv-word"), hero = $(".nv-hero");
  const cards = $$(".nv-card"), N = cards.length;
  const dashes = $("#nvDashes"), count = $("#nvCount");
  dashes.innerHTML = cards.map(() => "<i></i>").join("");
  const dashEls = [...dashes.children];
  const useVideo = () => !REDUCED && !phoneMQ.matches;
  let videoMode = useVideo();

  /* ── Units + fitted wordmark ── */
  let u = 1;
  function layout() {
    if (phoneMQ.matches) { sec.style.removeProperty("--u"); return; }
    u = document.documentElement.clientWidth / 1440;
    sec.style.setProperty("--u", u + "px");
    // stretch each word's tracking so its ink spans exactly the design width
    $$(".nv-part").forEach((part) => {
      part.style.letterSpacing = "0px";
      const n = part.children.length;
      const natural = part.getBoundingClientRect().width;
      part.style.letterSpacing = (+part.dataset.target * u - natural) / (n - 1) + "px";
    });
    placeCards();
  }

  /* ── Hero entrance: replays every time the hero comes back into view ── */
  [...$$(".nv-part > span"), $(".nv-reg")].forEach((el, i) => el.style.setProperty("--d", 0.25 + i * 0.055 + "s"));
  $$(".nv-copy i").forEach((el, i) => el.style.setProperty("--d", 0.85 + i * 0.07 + "s"));
  new IntersectionObserver((es) => es.forEach((e) => {
    if (e.intersectionRatio >= 0.3) sec.classList.add("hero-in");
    else if (!e.isIntersecting) sec.classList.remove("hero-in");
  }), { threshold: [0, 0.3] }).observe(hero);

  /* ── Stills for phones / reduced motion ── */
  function loadStills() {
    const h = $(".nv-still-hero"), s = $(".nv-still-story");
    if (!h.src) { h.src = stillUrl(STILL_HERO); h.alt = "A fennec fox character in orange shield sunglasses, a silver chain and a white varsity jacket"; }
    if (!s.src) { s.src = stillUrl(STILL_STORY); s.alt = "The fox character walking in a white varsity jacket"; }
  }

  /* ── Card geometry: which side each card sits on, so the figure stays clear ── */
  function placeCards() {
    const vh = innerHeight;
    const heroH = hero.offsetHeight, storyH = story.offsetHeight;
    const stageRun = stage.offsetHeight - vh, storyRun = storyH - vh;
    cards.forEach((c, i) => {
      let left = true;
      if (videoMode) {
        const p = (i + 0.5) / N;
        const P = (heroH + p * storyRun) / stageRun;
        const frac = Math.min(1, P / 0.85);
        left = frac > 0.8; // walking profile → cards on the right; final front view → left
      }
      c.classList.toggle("side-left", left);
    });
  }

  /* ── Scroll-driven card story ── */
  let lastActive = -1;
  function updateStory() {
    if (phoneMQ.matches) return;
    const r = story.getBoundingClientRect();
    const run = r.height - innerHeight;
    const p = clamp(-r.top / run);
    let best = 0, bestA = 0;
    cards.forEach((c, i) => {
      const local = (p - i / N) * N; // 0 → 1 across this card's slice
      let aIn = clamp(local / 0.3), aOut = i < N - 1 ? clamp((local - 0.78) / 0.22) : 0;
      if (REDUCED) { aIn = local >= 0 ? 1 : 0; aOut = i < N - 1 && local >= 1 ? 1 : 0; }
      const vis = aIn * (1 - aOut);
      const e = ease(aIn);
      c.style.opacity = vis.toFixed(3);
      c.style.visibility = vis > 0.002 ? "visible" : "hidden";
      if (!REDUCED) {
        c.style.transform = `translateY(${((1 - e) * 70 - ease(aOut) * 50).toFixed(1)}px) rotateX(${((1 - e) * -12).toFixed(2)}deg) scale(${(0.94 + 0.06 * e - 0.03 * aOut).toFixed(4)})`;
        c.querySelectorAll("h3 i").forEach((l, k) => (l.style.transform = `translateY(${((1 - e) * (105 + k * 20)).toFixed(1)}%)`));
        const pEl = c.querySelector("p");
        pEl.style.transform = `translateY(${((1 - e) * 24).toFixed(1)}px)`;
        pEl.style.opacity = e.toFixed(3);
        const dir = c.classList.contains("side-left") ? -1 : 1;
        c.querySelector(".nv-label").style.transform = `translateX(${(dir * (1 - e) * 16).toFixed(1)}px)`;
        c.querySelector(".nv-ico").style.transform = `scale(${(0.6 + 0.4 * e).toFixed(3)}) rotate(${((1 - e) * -25).toFixed(1)}deg)`;
      }
      dashEls[i].style.setProperty("--f", clamp(local / 0.85).toFixed(3));
      if (vis > bestA) { bestA = vis; best = i; }
    });
    dashes.style.opacity = bestA.toFixed(3);
    count.style.opacity = bestA.toFixed(3);
    if (best !== lastActive) {
      lastActive = best;
      dashes.style.setProperty("--dx", cards[best].classList.contains("side-left") ? 140 : 860);
      count.textContent = String(best + 1).padStart(2, "0") + " / " + N;
    }
    // giant wordmark drifts up as the hero scrolls away
    if (videoMode) {
      const st = stage.getBoundingClientRect().top;
      word.style.transform = `translateY(${(-40 * Math.min(1, Math.max(0, -st) / innerHeight)).toFixed(2)}%)`;
    }
  }

  /* ── Frame cache: every frame captured once as a JPEG, decoded on demand ── */
  const TOTAL = 241, LAST = TOTAL - 1;
  const blobs = new Array(TOTAL), edges = new Array(TOTAL);
  let captured = 0, firstShown = false, loading = false;
  const CW = 1280, CH = 720;

  function startCapture() {
    if (loading || !videoMode) return;
    loading = true;
    const holder = document.createElement("div");
    Object.assign(holder.style, { position: "fixed", left: "0", bottom: "0", width: "2px", height: "2px", opacity: "0.01", pointerEvents: "none", overflow: "hidden", zIndex: "-1" });
    const v = document.createElement("video");
    v.crossOrigin = "anonymous"; v.muted = true; v.playsInline = true; v.preload = "auto";
    Object.assign(v.style, { width: "2px", height: "2px" });
    holder.appendChild(v); document.body.appendChild(holder);
    const cap = document.createElement("canvas"); cap.width = CW; cap.height = CH;
    const cx = cap.getContext("2d", { willReadFrequently: true });
    let passes = 0;

    const avg = (x) => {
      const d = cx.getImageData(x, 0, 4, CH).data;
      let r = 0, g = 0, b = 0;
      for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
      const n = d.length / 4;
      return `rgb(${(r / n) | 0},${(g / n) | 0},${(b / n) | 0})`;
    };
    const grab = (mediaTime) => {
      const idx = Math.min(LAST, Math.round(mediaTime * 24));
      if (blobs[idx]) return;
      cx.drawImage(v, 0, 0, CW, CH);
      const e = [avg(0), avg(CW - 4)];
      blobs[idx] = "pending";
      cap.toBlob((b) => {
        if (!b) { blobs[idx] = undefined; return; }
        blobs[idx] = b; edges[idx] = e; captured++;
        if (!firstShown) { firstShown = true; dirty = true; requestAnimationFrame(() => requestAnimationFrame(() => sec.classList.add("scene-on"))); }
        dirty = true;
      }, "image/jpeg", 0.88);
    };
    const hasRVFC = "requestVideoFrameCallback" in HTMLVideoElement.prototype;
    const onFrame = (_, meta) => { grab(meta.mediaTime); if (!v.ended) v.requestVideoFrameCallback(onFrame); };
    if (hasRVFC) v.requestVideoFrameCallback(onFrame);
    else v.addEventListener("timeupdate", () => grab(v.currentTime));
    v.addEventListener("ended", () => {
      // a second, slower pass fills any frames the first one skipped
      if (captured < TOTAL - 6 && passes++ < 2) {
        v.playbackRate = 0.4; v.currentTime = 0;
        if (hasRVFC) v.requestVideoFrameCallback(onFrame);
        v.play().catch(() => {});
      } else setTimeout(() => holder.remove(), 500);
    });
    v.addEventListener("error", () => { videoMode = false; sec.classList.add("static"); loadStills(); placeCards(); });
    v.src = VIDEO;
    v.playbackRate = 0.75;
    v.play().then(() => (v.playbackRate = 0.75)).catch(() => {});
  }

  const bitmaps = new Map(); // idx → ImageBitmap (LRU)
  const MAX_BITMAPS = 36;
  let inflight = 0;
  function want(i) {
    if (i < 0 || i > LAST || bitmaps.has(i) || inflight >= 8) return;
    const b = blobs[i];
    if (!(b instanceof Blob)) return;
    bitmaps.set(i, null); inflight++;
    createImageBitmap(b).then((bm) => {
      inflight--;
      bitmaps.set(i, bm); dirty = true;
      while (bitmaps.size > MAX_BITMAPS) {
        // evict the decoded frame farthest from the playhead
        let far = -1, fd = -1;
        for (const [k, val] of bitmaps) { const d = Math.abs(k - cur); if (val && d > fd) { fd = d; far = k; } }
        if (far < 0) break;
        bitmaps.get(far).close(); bitmaps.delete(far);
      }
    }).catch(() => { inflight--; bitmaps.delete(i); });
  }
  const nearest = (i) => {
    for (let d = 0; d <= 12; d++) {
      if (bitmaps.get(i - d)) return i - d;
      if (bitmaps.get(i + d)) return i + d;
    }
    return -1;
  };

  /* ── Render loop ── */
  let cur = 0, lastT = 0, dirty = true, lastKey = "", running = false;
  function sizeCanvas() {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); dirty = true;
    }
  }
  function frame(now) {
    if (!running) return;
    const dt = lastT ? now - lastT : 16.7; lastT = now;
    updateStory();
    if (videoMode && firstShown) {
      sizeCanvas();
      const r = stage.getBoundingClientRect();
      const P = clamp(-r.top / (r.height - innerHeight));
      const target = Math.min(1, P / 0.85) * LAST;
      cur += (target - cur) * (1 - Math.pow(1 - 0.25, dt / 16.7));
      if (Math.abs(target - cur) < 0.02) cur = target;
      const i0 = Math.floor(cur), frac = cur - i0;
      const lo = Math.min(i0, Math.floor(target)) - 4, hi = Math.max(i0, Math.ceil(target)) + 14;
      for (let i = Math.max(0, i0); i <= Math.min(LAST, hi); i++) want(i);
      for (let i = Math.max(0, lo); i < i0; i++) want(i);
      draw(i0, frac);
    }
    requestAnimationFrame(frame);
  }
  function draw(i0, frac) {
    const W = canvas.width, H = canvas.height;
    const a = nearest(i0);
    if (a < 0) return;
    const b = frac > 0.01 && a === i0 && bitmaps.get(i0 + 1) ? i0 + 1 : -1;
    const t = ioEase(clamp((cur / LAST - 0.35) / 0.55));
    const key = `${a}|${b}|${frac.toFixed(2)}|${t.toFixed(3)}|${W}x${H}`;
    if (key === lastKey && !dirty) return;
    lastKey = key; dirty = false;
    // rect 0: hero framing (cover a 1440×900-proportioned box, top anchored); rect 1: fit height
    const boxH = Math.max((W * 900) / 1440, H);
    let w0 = W, h0 = (W * 9) / 16;
    if (h0 < boxH) { h0 = boxH; w0 = (h0 * 16) / 9; }
    const x0 = (W - w0) / 2, y0 = 0;
    const h1 = H, w1 = (H * 16) / 9, x1 = (W - w1) / 2, y1 = 0;
    const w = w0 + (w1 - w0) * t, h = h0 + (h1 - h0) * t, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
    const ed = edges[a] || ["#e9e6e1", "#e9e6e1"];
    ctx.globalAlpha = 1;
    ctx.fillStyle = ed[0]; ctx.fillRect(0, 0, W / 2, H);
    ctx.fillStyle = ed[1]; ctx.fillRect(W / 2, 0, W - W / 2, H);
    ctx.drawImage(bitmaps.get(a), x, y, w, h);
    if (b > 0) { ctx.globalAlpha = frac; ctx.drawImage(bitmaps.get(b), x, y, w, h); ctx.globalAlpha = 1; }
    // feather the frame edges into the side colours on wide screens
    const f = w * 0.06;
    if (x > 0) { const g = ctx.createLinearGradient(x, 0, x + f, 0); g.addColorStop(0, ed[0]); g.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = g; ctx.fillRect(x, 0, f, H); }
    if (x + w < W) { const g = ctx.createLinearGradient(x + w, 0, x + w - f, 0); g.addColorStop(0, ed[1]); g.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = g; ctx.fillRect(x + w - f, 0, f, H); }
  }

  /* ── Phones: cards reveal one by one as they scroll in ── */
  const cardIO = new IntersectionObserver((es) => es.forEach((e) => {
    e.target.classList.toggle("is-in", e.isIntersecting);
  }), { rootMargin: "0px 0px -12% 0px" });

  function applyMode() {
    videoMode = useVideo();
    sec.classList.toggle("static", !videoMode);
    if (!videoMode) loadStills();
    cards.forEach((c) => {
      if (phoneMQ.matches) {
        c.removeAttribute("style"); c.querySelectorAll("[style]").forEach((el) => el.removeAttribute("style"));
        if (!REDUCED) { c.classList.add("rv"); cardIO.observe(c); }
      } else { c.classList.remove("rv", "is-in"); cardIO.unobserve(c); }
    });
    layout();
  }
  phoneMQ.addEventListener?.("change", applyMode);
  addEventListener("resize", () => { layout(); dirty = true; });
  document.fonts?.ready.then(layout);
  applyMode();

  // start capturing frames early (well before the section is reached) and render only while near
  new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) startCapture();
  }), { rootMargin: "250% 0px" }).observe(sec);
  new IntersectionObserver((es) => es.forEach((e) => {
    running = e.isIntersecting;
    if (running) { lastT = 0; requestAnimationFrame(frame); }
  }), { rootMargin: "20% 0px" }).observe(sec);
})();
