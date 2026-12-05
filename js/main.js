(() => {
  const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const CFG = window.PHOTOS;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const small = () => innerWidth < 600;

  /* ── Photos: find photos/N.<ext>, fall back to a soft placeholder ── */
  const cache = new Map();
  function resolvePhoto(n) {
    if (cache.has(n)) return cache.get(n);
    const p = new Promise((done) => {
      let i = 0;
      const tryNext = () => {
        const list = CFG.candidates ? CFG.candidates(n) : CFG.exts.map((e) => `${CFG.folder}${n}.${e}`);
        if (i >= list.length) return done(null);
        const url = list[i++];
        const img = new Image();
        img.onload = () => done({ url, w: img.naturalWidth, h: img.naturalHeight });
        img.onerror = tryNext;
        img.src = url;
      };
      tryNext();
    });
    cache.set(n, p);
    return p;
  }
  function fillPh(el) {
    resolvePhoto(+el.dataset.photo).then((r) => {
      if (r) el.style.backgroundImage = `url("${r.url}")`;
      else el.classList.add("missing");
    });
  }
  const phEl = (n) => { const d = document.createElement("div"); d.className = "ph"; d.dataset.photo = n; return d; };
  const nums = Array.from({ length: CFG.count }, (_, i) => i + 1);

  // ribbon rows (each row duplicated so the marquee loops seamlessly)
  const half = Math.ceil(nums.length / 2);
  [["ribbonA", nums.slice(0, half)], ["ribbonB", nums.slice(half)]].forEach(([id, list]) => {
    const t = document.getElementById(id);
    [...list, ...list].forEach((n) => t.appendChild(phEl(n)));
  });
  // road strip
  const road = $("#roadPhotos");
  [24, 25, 26, 27, 24, 25, 26, 27].forEach((n, i) => { const d = phEl(n); d.style.setProperty("--r", (i % 2 ? 3 : -3) + "deg"); road.appendChild(d); });
  $$(".ph[data-photo]").forEach(fillPh);
  // the two cinematic portraits (hero + About)
  $$(".ph[data-src]").forEach((el) => {
    const src = CFG.cinematic && CFG.cinematic[el.dataset.src];
    if (src) el.style.backgroundImage = `url("${encodeURI(src)}")`;
  });

  /* ── Text reveals: split headings into words (keeps <em>) ── */
  $$("[data-split]").forEach((el) => {
    let i = 0;
    const walk = (node) => [...node.childNodes].forEach((n) => {
      if (n.nodeType !== 3) return walk(n);
      const frag = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) return frag.appendChild(document.createTextNode(" "));
        const w = document.createElement("span"); w.className = "w";
        const s = document.createElement("span"); s.style.setProperty("--i", i++); s.textContent = part;
        w.appendChild(s); frag.appendChild(w);
      });
      n.replaceWith(frag);
    });
    walk(el);
  });
  $$("[data-rv]").forEach((el) => {
    const sibs = $$(":scope > [data-rv]", el.parentElement);
    el.style.setProperty("--d", sibs.indexOf(el) * 0.12 + "s");
  });
  const rvIO = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("is-in"); rvIO.unobserve(e.target); }
  }), { rootMargin: "0px 0px -12% 0px" });
  const watchReveals = () => $$("[data-rv], [data-split], .chips, .arvela-word").forEach((el) => rvIO.observe(el));
  $$(".file-rows div").forEach((d, i) => (d.style.transitionDelay = 0.15 + i * 0.08 + "s"));
  $$(".chips li").forEach((d, i) => (d.style.transitionDelay = i * 0.09 + "s"));
  $$(".arvela-word span").forEach((d, i) => (d.style.transitionDelay = i * 0.12 + "s"));

  /* ── Effects ── */
  const heroFw = new Fireworks($("#heroFw"));
  $("#hero").addEventListener("click", (e) => {
    if (e.target.closest("a, button, .hero-portrait")) return;
    const r = heroFw.c.getBoundingClientRect();
    heroFw.launch(e.clientX - r.left, e.clientY - r.top);
  });
  const letterFw = new Fireworks($("#letterFw"), { auto: false });

  const lt = new LightningText($("#lightning"), {
    lines: small() ? ["HAPPY 40TH", "BIRTHDAY", "KUMAR"] : ["HAPPY 40TH", "BIRTHDAY KUMAR"],
    stack: true,
    hue: 40,
    onIgnited() { $$("[data-late]").forEach((el, i) => setTimeout(() => el.classList.add("is-in"), 300 + i * 250)); },
  });
  lt.init();

  // each argument is one line of balloon letters
  const party = (...lines) => {
    if (!lines.length) lines = ["HAPPY 40TH", "BIRTHDAY"];
    window.balloons?.();
    const fs = small() ? 40 : innerWidth < 1100 ? 80 : 100;
    setTimeout(() => window.textBalloons?.(lines.map((text) => ({ text, fontSize: fs, color: "#e9b54a" }))), 900);
  };
  $("#celebrate").addEventListener("click", () => party("HAPPY", "BIRTHDAY", "LEGEND"));

  /* ── Gate: ink splash, then the party ── */
  let opened = false;
  function openGate() {
    if (opened) return;
    opened = true;
    const ink = $("#ink");
    if (!REDUCED) ink.classList.add("go");
    setTimeout(() => {
      $("#gate").classList.add("is-open");
      document.body.classList.remove("is-locked");
      window.Summit?.load();
      watchReveals();
      heroFw.start();
      if (!REDUCED) { heroFw.finale(9); party(); }
    }, REDUCED ? 0 : 550);
    setTimeout(() => ink.classList.remove("go"), 1800);
  }
  $("#openBtn").addEventListener("click", openGate);

  /* ── Pointer: ink cursor, hero glow, colour spotlight on the portrait ── */
  const cur = $("#cursorInk");
  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    cur.classList.add("on");
    cur.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    cur.classList.toggle("big", !!e.target.closest("a, button, .tile, .planet, .hero-portrait"));
  });
  document.addEventListener("pointerleave", () => cur.classList.remove("on"));
  const hero = $("#hero");
  hero.addEventListener("pointermove", (e) => {
    const r = hero.getBoundingClientRect();
    hero.style.setProperty("--mx", ((e.clientX - r.left) / r.width) * 100 + "%");
    hero.style.setProperty("--my", ((e.clientY - r.top) / r.height) * 100 + "%");
  });
  const arch = $(".arch"), portrait = $("#portrait");
  let pr = 0, prT = 0;
  portrait.addEventListener("pointermove", (e) => {
    const r = arch.getBoundingClientRect();
    arch.style.setProperty("--px", e.clientX - r.left + "px");
    arch.style.setProperty("--py", e.clientY - r.top + "px");
    prT = 120;
  });
  portrait.addEventListener("pointerleave", () => (prT = 0));
  // touch / idle: the spotlight slowly wanders so phones get the effect too
  let idleT = 0;
  (function spot(now) {
    pr += (prT - pr) * 0.08;
    if (prT === 0 && matchMedia("(hover: none)").matches) {
      idleT = now / 1000;
      const r = arch.getBoundingClientRect();
      arch.style.setProperty("--px", r.width * (0.5 + 0.3 * Math.sin(idleT * 0.7)) + "px");
      arch.style.setProperty("--py", r.height * (0.4 + 0.2 * Math.cos(idleT * 0.9)) + "px");
      pr += (90 - pr) * 0.08;
    }
    arch.style.setProperty("--pr", pr.toFixed(1) + "px");
    requestAnimationFrame(spot);
  })(0);

  /* ── Tilt cards ── */
  if (!REDUCED) $$("[data-tilt]").forEach((c) => {
    c.addEventListener("pointermove", (e) => {
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      c.style.setProperty("--ry", (x - 0.5) * 14 + "deg");
      c.style.setProperty("--rx", (0.5 - y) * 14 + "deg");
      c.style.setProperty("--gx", x * 100 + "%");
      c.style.setProperty("--gy", y * 100 + "%");
    });
    c.addEventListener("pointerleave", () => { c.style.setProperty("--rx", 0); c.style.setProperty("--ry", 0); });
  });

  /* ── Count-ups ── */
  const countIO = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    countIO.unobserve(e.target);
    const el = e.target, end = +el.dataset.count, plain = "plain" in el.dataset;
    const start = end > 1900 ? 1986 : 0;
    const fmt = (v) => (plain ? String(Math.round(v)) : Math.round(v).toLocaleString("en-IN"));
    if (REDUCED) return (el.textContent = fmt(end));
    const t0 = performance.now(), dur = 1800;
    const step = (now) => { const k = 1 - Math.pow(1 - clamp01((now - t0) / dur), 3); el.textContent = fmt(start + (end - start) * k); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }), { threshold: 0.6 });
  $$("[data-count]").forEach((el) => countIO.observe(el));

  /* ── Scroll scenes: progress bar, bike ride, timeline ── */
  const bar = $("#progress"), ride = $("#ride"), year = $("#rideYear"), tl = $("#tl"), tlItems = $$("li", tl);
  function onScroll() {
    const h = document.documentElement.scrollHeight - innerHeight;
    bar.style.setProperty("--p", (scrollY / h).toFixed(4));
    const rr = ride.getBoundingClientRect();
    const rp = clamp01(-rr.top / (rr.height - innerHeight));
    ride.style.setProperty("--rp", rp.toFixed(4));
    year.textContent = 2011 + Math.round(rp * 15);
    const tr = tl.getBoundingClientRect();
    tl.style.setProperty("--tp", clamp01((innerHeight * 0.65 - tr.top) / tr.height).toFixed(4));
    tlItems.forEach((li) => li.classList.toggle("on", li.getBoundingClientRect().top < innerHeight * 0.7));
  }
  let ticking = false;
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; onScroll(); }); } }, { passive: true });
  addEventListener("resize", onScroll);
  onScroll();

  /* ── The letter writes itself ── */
  const LETTER = [
    "Dear Kumar,", "",
    "Some people make life beautiful simply by being a part of it. You are one of those rare people.", "",
    "Your kindness, simplicity, love for animals, adventurous spirit, faith and unique personality make you truly extraordinary.", "",
    "You are not just my brother. You are someone I admire, someone I cherish and someone I am incredibly proud of.", "",
    "May your coffee always be strong, your dosai always be crispy, your Royal Enfield journeys never end and your adventures become even more exciting.", "",
    "May Lord Ayyappan bless you with good health, endless happiness, peace, prosperity and success in every journey of your life.", "",
    "May ARVELA reach greater heights, and may every dream you have become a beautiful reality.", "",
    "No matter how old you grow, you will always be the most awesome person in my world.", "",
    "**Happy 40th Birthday, My Dear Brother!**",
    "Stay Happy. Stay Healthy. Stay Adventurous. Stay Awesome.", "",
    "Swamiye Saranam Ayyappa! 🙏",
  ].join("\n");
  const SIGN = "With Endless Love ❤️";
  const out = $("#letterText"), pen = $("#pen");
  const esc = (s) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
  const render = (s, done) => {
    out.innerHTML = esc(s).replace(/\*\*(.+?)(\*\*|$)/g, "<b>$1</b>").replace(/\*+$/, "") + (done ? `\n<span class="sig">${SIGN}</span>` : "");
    if (!done) out.appendChild(pen);
  };
  let typing = false, finished = false, idx = 0, timer = null;
  function finishLetter() {
    if (finished) return;
    finished = true; clearTimeout(timer);
    pen.classList.remove("on");
    render(LETTER, true);
    $("#skipLetter").hidden = true;
    letterFw.start(); letterFw.finale(8); party("HAPPY", "BIRTHDAY", "LOVE YOU");
    setTimeout(() => letterFw.stop(), 9000);
  }
  function typeNext() {
    idx++;
    render(LETTER.slice(0, idx), false);
    if (idx >= LETTER.length) return finishLetter();
    const ch = LETTER[idx - 1];
    timer = setTimeout(typeNext, ch === "\n" ? 260 : /[.,!]/.test(ch) ? 180 : 16 + Math.random() * 22);
  }
  const letterIO = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting || typing) return;
    typing = true; letterIO.disconnect();
    if (REDUCED) return finishLetter();
    pen.classList.add("on");
    typeNext();
  }), { threshold: 0.35 });
  letterIO.observe($("#paper"));
  $("#skipLetter").addEventListener("click", finishLetter);

  /* ── Wishes wall (saved in this browser) + optional email ── */
  const KEY = "kumar40-wishes";
  const wall = $("#wall");
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
  const save = (list) => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch {} };
  const same = (a, b) => a.name === b.name && a.wish === b.wish && (a.memory || "") === (b.memory || "") && (a.rel || "") === (b.rel || "");
  // clear the test wish that was added by mistake
  save(load().filter((w) => !(w.name === "aaa" && w.wish === "Happy Birthday" && w.memory === "Hii")));
  const card = (w) => {
    const c = document.createElement("article");
    c.className = "wish-card";
    const x = document.createElement("button");
    x.type = "button"; x.className = "wish-del"; x.textContent = "×"; x.setAttribute("aria-label", "Remove this wish");
    x.addEventListener("click", () => {
      const list = load(), i = list.findIndex((o) => same(o, w));
      if (i > -1) { list.splice(i, 1); save(list); }
      c.remove();
    });
    const h = document.createElement("h4"); h.textContent = w.name;
    const s = document.createElement("small"); s.textContent = w.rel || "Well-wisher";
    const p = document.createElement("p"); p.textContent = w.wish;
    c.append(x, h, s, p);
    if (w.memory) { const m = document.createElement("p"); m.className = "mem"; m.textContent = "“" + w.memory + "”"; c.appendChild(m); }
    return c;
  };
  load().forEach((w) => wall.appendChild(card(w)));
  $("#wishForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.target, w = Object.fromEntries(new FormData(f));
    Object.keys(w).forEach((k) => (w[k] = String(w[k]).trim()));
    if (!w.name || !w.wish) return;
    const list = load(); list.unshift(w);
    try { localStorage.setItem(KEY, JSON.stringify(list)); } catch {}
    wall.prepend(card(w));
    const body = `Name: ${w.name}\nRelationship: ${w.rel}\n\nBirthday wishes:\n${w.wish}\n\nFavourite memory:\n${w.memory}`;
    const ml = $("#mailLink");
    ml.href = `mailto:kumar.vekay@hotmail.com?subject=${encodeURIComponent("Happy 40th Birthday, Kumar! — from " + w.name)}&body=${encodeURIComponent(body)}`;
    ml.hidden = false;
    f.reset();
    party("THANK YOU");
  });

  /* ── Run effects only while visible ── */
  const fxIO = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.target.id === "hero" && opened) e.isIntersecting ? heroFw.start() : heroFw.stop();
    if (e.target.id === "strike") {
      if (e.intersectionRatio >= 0.5) lt.start();
      else if (!e.isIntersecting) lt.stop();
    }
  }), { threshold: [0, 0.5] });
  fxIO.observe(hero); fxIO.observe($("#strike"));

  // preview helper: ?open skips the gate, ?open&to=gallery jumps to a section
  const qs = new URLSearchParams(location.search);
  if (qs.has("open")) { openGate(); const to = qs.get("to"); if (to) setTimeout(() => (window.smoothTo ? window.smoothTo("#" + to, { immediate: true }) : $("#" + to)?.scrollIntoView({ behavior: "instant" })), 700); }
})();
