/* Motion layer: Lenis smooth scrolling + GSAP section-headline animations.
   Lenis eases wheel / trackpad scrolling (touch keeps native momentum) and is
   driven by GSAP's ticker so ScrollTrigger stays in lockstep with it.
   Each section headline is split (SplitText) into words and letters that flip
   up into place when the section arrives, and fold away again when you scroll
   back above it, so they replay every visit.
   Runs before main.js and takes those headlines over from its simpler reveal. */
(() => {
  const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const { gsap, ScrollTrigger, SplitText, Lenis } = window;
  if (!gsap || !ScrollTrigger) return; // CDN-free vendor copies; if missing, main.js reveals still work
  gsap.registerPlugin(ScrollTrigger, ...(SplitText ? [SplitText] : []));

  /* ── Smooth scroll ── */
  let lenis = null;
  if (Lenis && !REDUCED) {
    lenis = new Lenis({
      lerp: 0.085,
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 1.4,
      anchors: { offset: 0 },
      autoRaf: false,
      // let the gallery's photo page, list, drawer and any scrollable box scroll natively
      prevent: (node) => !!(node.closest && node.closest(".rgp, .rgl, .rgd, [data-lenis-prevent], textarea, select")),
    });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    window.__lenis = lenis;
    // pause while the opening gate or a full-screen overlay locks the page
    const sync = () => {
      const locked = document.body.classList.contains("is-locked") || document.documentElement.classList.contains("rg-lock");
      locked ? lenis.stop() : lenis.start();
    };
    const mo = new MutationObserver(sync);
    mo.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    sync();
  }
  // one helper the other scripts use, so programmatic jumps go through Lenis too
  window.smoothTo = (target, opts = {}) => {
    const el = typeof target === "string" ? document.querySelector(target) : target;
    if (!el) return;
    if (lenis) lenis.scrollTo(el, { duration: opts.immediate ? 0 : 1.4, immediate: !!opts.immediate, force: true });
    else el.scrollIntoView({ behavior: opts.immediate || REDUCED ? "auto" : "smooth" });
  };

  /* ── Section headlines ── */
  if (!SplitText || REDUCED) return;
  const SKIP = ".sm-word, .nv-word, .arvela-word, .rg-h1, .sr-only";
  const heads = [...document.querySelectorAll("section h2")].filter((h) => !h.matches(SKIP));
  heads.forEach((h) => {
    h.removeAttribute("data-split"); // main.js would otherwise split it too
    h.classList.add("hl");
    const eyebrow = h.previousElementSibling && h.previousElementSibling.classList.contains("eyebrow") ? h.previousElementSibling : null;
    SplitText.create(h, {
      type: "words,chars",
      wordsClass: "hl-w",
      charsClass: "hl-c",
      autoSplit: true, // re-splits when fonts load or the width changes
      onSplit(self) {
        const tl = gsap.timeline({
          scrollTrigger: { trigger: h, start: "top 88%", end: "bottom top", toggleActions: "play none none reverse" },
        });
        tl.from(self.chars, {
          yPercent: 115,
          rotationX: -85,
          opacity: 0,
          transformOrigin: "50% 100% -0.2em",
          duration: 1.05,
          ease: "expo.out",
          stagger: { each: 0.022, from: "start" },
        });
        if (eyebrow) tl.from(eyebrow, { letterSpacing: "0.6em", opacity: 0, duration: 1.1, ease: "expo.out" }, 0);
        return tl;
      },
    });
  });
  // pinned/sticky sections change the page height after load; re-measure once everything settles
  addEventListener("load", () => ScrollTrigger.refresh());
  document.fonts && document.fonts.ready.then(() => ScrollTrigger.refresh());
})();
