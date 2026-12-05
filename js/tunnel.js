/* Tunnel of memories: a hollow cylinder lined with Kumar's photos.
   The camera dives down the tube, turns to face the wall, holds, then floats back
   out on an 11 s loop (not tied to scroll) while the tube slowly twists.

   Drawn with WebGL in a single draw call: every tile is two triangles placed in the
   vertex shader, all 74 photos come from one packed image (js/tunnel-atlas.js).
   That image is embedded as data, so WebGL may use it even from file://. */
(() => {
  const sec = document.getElementById("tunnel");
  const CFG = window.PHOTOS;
  let ATLAS = null; // js/tunnel-atlas.js, fetched in the background below
  if (!sec || !CFG) return;
  const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const view = document.getElementById("tnView"), copy = document.getElementById("tnCopy"), depthEl = document.getElementById("tnDepth");

  const TUBE = { radius: 6, length: 70, around: 14, rings: 28, fill: 0.93 };
  const TAU = Math.PI * 2;
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const smooth = (a, b, v) => { const k = clamp01((v - a) / (b - a)); return k * k * (3 - 2 * k); };
  const cameraAt = (p) => {
    const dive = smooth(0, 0.62, p), turn = smooth(0.55, 1, p);
    return { z: -2 - dive * (TUBE.length - 16) - turn * 4, y: -turn * TUBE.radius * 0.18, pitch: turn * (Math.PI / 2) };
  };
  const autoDive = (t, period = 11) => {
    const c = (t % period) / period;
    if (c < 0.12) return 0;
    if (c < 0.5) return smooth(0.12, 0.5, c);
    if (c < 0.66) return 1;
    return 1 - smooth(0.66, 1, c);
  };
  const STEP = TAU / TUBE.around, PITCH = TUBE.length / TUBE.rings;
  const TW = TUBE.radius * STEP * TUBE.fill, TH = PITCH * TUBE.fill;
  const N = Math.min(CFG.count, 81); // the packed image holds a 9×9 grid
  const photoFor = (ring, i) => (i * 3 + ring * 5 + (ring % 2) * 7) % N; // 0-based

  const tiles = [];
  for (let ring = 0; ring < TUBE.rings; ring++) for (let i = 0; i < TUBE.around; i++) {
    tiles.push({ theta: i * STEP + (ring % 2 ? STEP / 2 : 0), z: -(ring + 0.5) * PITCH, photo: photoFor(ring, i) });
  }

  /* ── WebGL ── */
  const canvas = document.createElement("canvas");
  canvas.className = "tn-canvas";
  view.appendChild(canvas);
  const end40 = document.createElement("b");
  end40.className = "tn-end40";
  end40.textContent = "40";
  view.appendChild(end40);
  const gl = N ? canvas.getContext("webgl", { antialias: true, alpha: false, powerPreference: "high-performance" }) : null;
  if (!gl) { sec.classList.add("tn-flat"); return; }

  const VS = `
    attribute vec2 aCorner;
    attribute vec4 aTile;
    uniform float uTwist, uCamZ, uCamY, uPitch, uAspect, uTanHalf, uHover, uHoverAmt, uRadius;
    uniform vec2 uSize;
    varying vec2 vUv; varying float vPhoto; varying float vDist; varying float vHov;
    void main() {
      float th = aTile.x + uTwist;
      float s = sin(th), c = cos(th);
      float hov = abs(aTile.w - uHover) < 0.5 ? uHoverAmt : 0.0;
      float lift = 1.0 - 0.06 * hov, sc = 1.0 + 0.08 * hov;
      vec3 centre = vec3(uRadius * c * lift, uRadius * s * lift, aTile.y);
      vec3 p = centre + vec3(s, -c, 0.0) * aCorner.x * uSize.x * sc + vec3(0.0, 0.0, 1.0) * aCorner.y * uSize.y * sc;
      vec3 q = p - vec3(0.0, uCamY, uCamZ);
      float sp = sin(uPitch), cp = cos(uPitch);
      float y = dot(q, vec3(0.0, cp, sp));
      float depth = dot(q, vec3(0.0, sp, -cp));
      float n = 0.1, f = 200.0;
      gl_Position = vec4(q.x / (uTanHalf * uAspect), y / uTanHalf, (depth * (f + n) - 2.0 * f * n) / (f - n), depth);
      vUv = vec2(aCorner.x + 0.5, 0.5 - aCorner.y);
      vPhoto = aTile.z; vDist = length(q); vHov = hov;
    }`;
  const FS = `
    precision highp float;
    uniform sampler2D uTex;
    uniform vec2 uGrid, uSize, uCellInset;
    uniform vec3 uBg;
    varying vec2 vUv; varying float vPhoto; varying float vDist; varying float vHov;
    void main() {
      vec2 hs = uSize * 0.5, pt = (vUv - 0.5) * uSize;
      float r = 0.16;
      vec2 d = abs(pt) - (hs - r);
      float sd = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
      if (sd > 0.0) discard;
      float col = mod(vPhoto + 0.5, uGrid.x) - 0.5, row = floor((vPhoto + 0.5) / uGrid.x);
      vec2 uv = (vec2(col, row) + uCellInset + vUv * (1.0 - 2.0 * uCellInset)) / uGrid;
      vec3 c = texture2D(uTex, uv).rgb * (1.0 + 0.12 * vHov);
      float fog = clamp((vDist - 12.0) / 52.0, 0.0, 0.9);
      gl_FragColor = vec4(mix(c, uBg, fog), 1.0);
    }`;
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (err) { console.warn("tunnel:", err); sec.classList.add("tn-flat"); return; }
  gl.useProgram(prog);

  // one static buffer: 6 vertices per tile (corner xy, theta, z, photo, id)
  const CORNERS = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
  const data = new Float32Array(tiles.length * 36);
  let off = 0;
  tiles.forEach((t, id) => CORNERS.forEach(([cx, cy]) => { data.set([cx, cy, t.theta, t.z, t.photo, id], off); off += 6; }));
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  const aCorner = gl.getAttribLocation(prog, "aCorner"), aTile = gl.getAttribLocation(prog, "aTile");
  gl.enableVertexAttribArray(aCorner); gl.vertexAttribPointer(aCorner, 2, gl.FLOAT, false, 24, 0);
  gl.enableVertexAttribArray(aTile); gl.vertexAttribPointer(aTile, 4, gl.FLOAT, false, 24, 8);
  const U = {};
  ["uTwist", "uCamZ", "uCamY", "uPitch", "uAspect", "uTanHalf", "uHover", "uHoverAmt", "uRadius", "uSize", "uTex", "uGrid", "uCellInset", "uBg"].forEach((n) => (U[n] = gl.getUniformLocation(prog, n)));
  const BG = [0x15 / 255, 0x11 / 255, 0x0c / 255];
  gl.uniform1f(U.uRadius, TUBE.radius);
  gl.uniform2f(U.uSize, TW, TH);
  gl.uniform2f(U.uGrid, 9, 9);
  gl.uniform2f(U.uCellInset, 0.004, 0.004);
  gl.uniform3f(U.uBg, BG[0], BG[1], BG[2]);
  gl.uniform1i(U.uTex, 0);
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(BG[0], BG[1], BG[2], 1);

  // the packed photo image (NPOT in WebGL1: clamp, no mipmaps)
  let texReady = false;
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
  const atlasImg = new Image();
  atlasImg.onload = () => {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlasImg);
    texReady = true;
    draw();
  };
  // load the ~0.9 MB packed image without holding up the page
  const atlasScript = document.createElement("script");
  atlasScript.src = "js/tunnel-atlas.js";
  atlasScript.async = true;
  atlasScript.onload = () => {
    ATLAS = window.TUNNEL_ATLAS;
    if (!ATLAS) return;
    gl.uniform2f(U.uGrid, ATLAS.cols, ATLAS.rows);
    atlasImg.src = ATLAS.src;
  };
  document.head.appendChild(atlasScript);

  /* ── size ── */
  let W = 1, H = 1;
  const tanHalf = Math.tan((70 * Math.PI) / 360);
  const layout = () => {
    W = view.clientWidth || innerWidth; H = view.clientHeight || innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(U.uAspect, W / H);
    gl.uniform1f(U.uTanHalf, tanHalf);
  };
  addEventListener("resize", () => { layout(); draw(); });
  layout();

  /* ── drawing ── */
  let p = 0, twist = 0, hovered = -1, hoverAmt = 0;
  // world point → CSS pixels inside the view (for hover, clicks and the "40")
  function project(x, y, z) {
    const c = cameraAt(p), sp = Math.sin(c.pitch), cp = Math.cos(c.pitch);
    const qy = y - c.y, qz = z - c.z;
    const depth = qy * sp - qz * cp;
    if (depth < 0.1) return null;
    const vy = qy * cp + qz * sp;
    return { x: W / 2 + (x / (tanHalf * (W / H) * depth)) * (W / 2), y: H / 2 - (vy / (tanHalf * depth)) * (H / 2), depth };
  }
  function draw() {
    const c = cameraAt(p);
    gl.uniform1f(U.uTwist, twist);
    gl.uniform1f(U.uCamZ, c.z); gl.uniform1f(U.uCamY, c.y); gl.uniform1f(U.uPitch, c.pitch);
    gl.uniform1f(U.uHover, hovered); gl.uniform1f(U.uHoverAmt, hoverAmt);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (texReady) gl.drawArrays(gl.TRIANGLES, 0, tiles.length * 6);
    // the gold "40" floats at the far end of the tube
    const e = project(0, 0, -TUBE.length);
    if (e) {
      const size = ((TUBE.radius * 0.9) / (tanHalf * e.depth)) * (H / 2);
      end40.style.transform = `translate(${e.x.toFixed(1)}px, ${e.y.toFixed(1)}px) scale(${(size / 280).toFixed(4)}) translate(-50%, -50%)`;
      end40.style.opacity = 1;
    } else end40.style.opacity = 0;
    copy.classList.toggle("away", p > 0.08);
    depthEl.style.opacity = (1 - smooth(0.5, 0.95, p)).toFixed(3);
  }

  /* ── hover + click: the tile under the pointer, found by projecting its corners ── */
  let mouse = null;
  function tileAt(mx, my) {
    let best = -1, bestDepth = Infinity, rect = null;
    tiles.forEach((t, id) => {
      const th = t.theta + twist, s = Math.sin(th), c = Math.cos(th);
      const cx = TUBE.radius * c, cy = TUBE.radius * s;
      const pts = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([u, v]) => project(cx + s * u * TW, cy - c * u * TW, t.z + v * TH));
      if (pts.some((q) => !q)) return;
      let sign = 0, inside = true;
      for (let k = 0; k < 4 && inside; k++) {
        const a = pts[k], b = pts[(k + 1) % 4];
        const cr = (b.x - a.x) * (my - a.y) - (b.y - a.y) * (mx - a.x);
        if (cr) { if (!sign) sign = Math.sign(cr); else if (Math.sign(cr) !== sign) inside = false; }
      }
      if (inside && pts[0].depth < bestDepth) {
        bestDepth = pts[0].depth; best = id;
        const xs = pts.map((q) => q.x), ys = pts.map((q) => q.y);
        rect = { left: Math.min(...xs), top: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
      }
    });
    return { id: best, rect };
  }
  view.addEventListener("pointermove", (e) => { const r = view.getBoundingClientRect(); mouse = { x: e.clientX - r.left, y: e.clientY - r.top }; });
  view.addEventListener("pointerleave", () => { mouse = null; });
  view.addEventListener("click", (e) => {
    const r = view.getBoundingClientRect();
    const hit = tileAt(e.clientX - r.left, e.clientY - r.top);
    if (hit.id < 0 || !window.RingGallery) return;
    const rc = hit.rect;
    window.RingGallery.openPage(tiles[hit.id].photo + 1, { left: rc.left + r.left, top: rc.top + r.top, width: rc.width, height: rc.height });
  });

  /* ── loop, only while on screen; the dive restarts from the mouth each visit ── */
  let raf = 0, visible = false, born = 0, last = 0, hoverTick = 0;
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const target = REDUCED ? 0 : autoDive((now - born) / 1000);
    p += (target - p) * (REDUCED ? 1 : Math.min(1, dt * 6));
    if (!REDUCED) twist += dt * 1.4 * (TAU / 60);
    if (mouse && now - hoverTick > 80) {
      hoverTick = now;
      const id = tileAt(mouse.x, mouse.y).id;
      if (id !== hovered) { hovered = id; hoverAmt = 0; }
      canvas.style.cursor = id >= 0 ? "pointer" : "";
    } else if (!mouse && hovered >= 0) { hovered = -1; canvas.style.cursor = ""; }
    hoverAmt += ((hovered >= 0 ? 1 : 0) - hoverAmt) * Math.min(1, dt * 10);
    draw();
    raf = visible ? requestAnimationFrame(frame) : 0;
  };
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !raf) { born = last = performance.now(); p = 0; layout(); raf = requestAnimationFrame(frame); }
  }).observe(sec);
  draw();
})();
