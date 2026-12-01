/**
 * The Theme Switch's engine — three ways to switch a theme.
 *
 * DROPLET: Giọt nước rơi xuống icon, nén dẹt và lan tỏa vòng tròn (circle clip) đổi theme.
 * RAIN: Mưa rơi xiên góc, tạo tia splash và các vũng nước loang dần phủ kín toàn màn hình.
 * DIWALI: Pháo hoa bay từ icon tỏa khắp màn hình nổ hoa pháo kèm âm thanh Web Audio.
 */

const THEMES = {
  light: { bg: "#f8fafc", ring: "rgba(0, 0, 0, 0.12)" },
  dark: { bg: "#0b1120", ring: "rgba(255, 255, 255, 0.15)" },
};

const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const EASE_DRAWER = "cubic-bezier(0.32, 0.72, 0, 1)";
const WATCHDOG_MS = 4500;

const noop = () => {};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const finished = (anim) => (anim && anim.finished ? anim.finished.then(noop, noop) : Promise.resolve());
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const rand = (a, b) => a + Math.random() * (b - a);
const easeInOutCubic = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const easeOutCubic = (p) => 1 - Math.pow(1 - p, 3);

function transparentOf(hex) {
  if (!hex || !hex.startsWith('#')) return 'rgba(0,0,0,0)';
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, 0)`;
}

function springLinear(durationS, bounce) {
  const zeta = 1 - bounce;
  const omega = (2 * Math.PI) / durationS;
  const wd = omega * Math.sqrt(Math.max(0.01, 1 - zeta * zeta));
  const pts = [];
  for (let i = 0, n = 48; i <= n; i++) {
    const t = (durationS * i) / n;
    const x = 1 - Math.exp(-zeta * omega * t) * (Math.cos(wd * t) + ((zeta * omega) / wd) * Math.sin(wd * t));
    pts.push(i === n ? "1" : x.toFixed(4));
  }
  return `linear(${pts.join(", ")})`;
}

const SPRING_MS = 480;

/* ── Rain Math ─────────────────────────────────────────────────────────── */

const RAIN = {
  spawnMs: 800,
  windDeg: 9,
  puddleArea: 90 * 90,
  minPuddles: 30,
  maxPuddles: 140,
  ambientRatio: 1.2,
  spreadTauMs: 250,
  creepPxPerS: 15,
  mergeMs: 440,
  splashGravity: 2200,
  rippleMs: 400,
  tailMs: 350,
};

function puddleBase(p, t) {
  const age = Math.max(0, t - p.born);
  const tau = p.tau || RAIN.spreadTauMs;
  const creep = p.creep != null ? p.creep : RAIN.creepPxPerS;
  return p.r0 + (p.rmax - p.r0) * (1 - Math.exp(-age / tau)) + (creep * age) / 1000;
}

function coverageScale(spots, t, w, h) {
  const n = spots.length;
  if (!n) return 1;
  const cell = Math.max(40, Math.max(w, h) / 40);
  const cols = Math.ceil(w / cell);
  const rows = Math.ceil(h / cell);
  const half = Math.hypot(w / cols, h / rows) / 2;
  const bases = new Array(n);
  let maxBase = 0;
  for (let i = 0; i < n; i++) {
    bases[i] = puddleBase(spots[i], t);
    if (bases[i] > maxBase) maxBase = bases[i];
  }
  const B = cell * 2;
  const nx = Math.max(1, Math.ceil(w / B));
  const ny = Math.max(1, Math.ceil(h / B));
  const buckets = Array.from({ length: nx * ny }, () => []);
  for (let i = 0; i < n; i++) {
    const bx = clamp(Math.floor(spots[i].x / B), 0, nx - 1);
    const by = clamp(Math.floor(spots[i].y / B), 0, ny - 1);
    buckets[by * nx + bx].push(i);
  }
  const maxRing = Math.max(nx, ny);
  let worst = 1;
  for (let iy = 0; iy < rows; iy++) {
    for (let ix = 0; ix < cols; ix++) {
      const x = ((ix + 0.5) * w) / cols;
      const y = ((iy + 0.5) * h) / rows;
      const cbx = clamp(Math.floor(x / B), 0, nx - 1);
      const cby = clamp(Math.floor(y / B), 0, ny - 1);
      let best = Infinity;
      for (let r = 0; r <= maxRing; r++) {
        if (r >= 1 && ((r - 1) * B + half) / maxBase >= best) break;
        for (let gy = cby - r; gy <= cby + r; gy++) {
          if (gy < 0 || gy >= ny) continue;
          for (let gx = cbx - r; gx <= cbx + r; gx++) {
            if (gx < 0 || gx >= nx) continue;
            if (Math.max(Math.abs(gx - cbx), Math.abs(gy - cby)) !== r) continue;
            for (const q of buckets[gy * nx + gx]) {
              const need = (Math.hypot(x - spots[q].x, y - spots[q].y) + half) / bases[q];
              if (need < best) best = need;
            }
          }
        }
      }
      if (best > worst) worst = best;
    }
  }
  return worst * 1.01;
}

/* ── Diwali Math ───────────────────────────────────────────────────────── */

const DIWALI = {
  launchGapMs: 40,
  minBurstDist: 100,
  dragK: 2.3,
  gravity: 40,
  bloomTauMs: 400,
  settleMs: 280,
  mergeMs: 420,
  trailSparksPerS: 100,
};

function starPos(d, t) {
  const age = Math.max(0, (t - d.born) / 1000);
  const k = DIWALI.dragK;
  const g = DIWALI.gravity;
  const e = 1 - Math.exp(-k * age);
  return { x: d.x0 + (d.vx / k) * e, y: d.y0 + (g / k) * age + ((d.vy - g / k) * e) / k };
}

function dotRadius(d, t) {
  const age = Math.max(0, t - d.born);
  return d.r0 + (d.rmax - d.r0) * (1 - Math.exp(-age / DIWALI.bloomTauMs));
}

function makeStars(s, scale, cellR) {
  const stars = [];
  const count = Math.round((s.kind === "ring" ? 90 : 120) * Math.sqrt(scale));
  const tilt = rand(0, Math.PI);
  const squash = rand(0.45, 0.8);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rand(-0.06, 0.06);
    let v;
    if (s.kind === "ring") {
      v = s.speed * (i % 3 ? rand(0.96, 1.04) : Math.sqrt(Math.random()));
    } else if (i % 2) {
      const c = rand(-1, 1);
      v = s.speed * Math.sqrt(1 - c * c) * rand(0.9, 1.05);
    } else {
      v = s.speed * Math.sqrt(Math.random()) * rand(0.95, 1.05);
    }
    let vx = Math.cos(a) * v;
    let vy = Math.sin(a) * v;
    if (s.kind === "ring" && i % 3) {
      const rx = vx;
      const ry = vy * squash;
      vx = rx * Math.cos(tilt) - ry * Math.sin(tilt);
      vy = rx * Math.sin(tilt) + ry * Math.cos(tilt);
    }
    stars.push({
      x0: s.tx,
      y0: s.ty,
      vx,
      vy,
      born: s.burst,
      r0: 1.4 * Math.min(1.3, scale + 0.2),
      rmax: cellR * 0.17 * rand(0.75, 1.25),
    });
  }
  return stars;
}

function planDiwali(w, h, origin) {
  const scale = clamp(Math.sqrt((w * h) / (1280 * 800)), 0.7, 1.3);
  const target = clamp(Math.round((w * h) / 120000), 5, 12);
  const cols = Math.max(2, Math.round(Math.sqrt((target * w) / h)));
  const rows = Math.max(2, Math.round(target / cols));
  const cw = w / cols;
  const ch = h / rows;
  const cellR = Math.sqrt(cw * ch) / 2;
  const reach = (1.25 * Math.hypot(cw, ch)) / 2;
  const minDist = DIWALI.minBurstDist * scale;

  const pts = [];
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      let x = (gx + 0.5 + rand(-0.28, 0.28)) * cw;
      let y = (gy + 0.5 + rand(-0.28, 0.28)) * ch;
      let d = Math.hypot(x - origin.x, y - origin.y);
      if (d < minDist) {
        const a = d > 0.001 ? Math.atan2(y - origin.y, x - origin.x) : rand(0, Math.PI * 2);
        x = origin.x + Math.cos(a) * minDist;
        y = origin.y + Math.sin(a) * minDist;
        d = minDist;
      }
      pts.push({ x, y, d });
    }
  }
  pts.sort((a, b) => a.d - b.d);

  const shells = pts.map((p, i) => {
    const launch = i * DIWALI.launchGapMs + rand(0, 20);
    const flight = clamp(240 + p.d * 0.45, 280, 580);
    return {
      x0: origin.x,
      y0: origin.y,
      tx: p.x,
      ty: p.y,
      launch,
      flight,
      burst: launch + flight,
      kind: i % 4 === 3 ? "ring" : "peony",
      crackle: Math.random() < 0.3,
      speed: reach * DIWALI.dragK * rand(0.92, 1.08),
      curve: rand(-0.1, 0.1) * p.d,
      launched: false,
      burstDone: false,
      stars: [],
      sparkDebt: 0,
      prevPos: null,
    };
  });

  const stars = [];
  for (const s of shells) {
    s.stars = makeStars(s, scale, cellR);
    stars.push(...s.stars);
  }

  const ignition = { x: origin.x, y: origin.y, born: 0, r0: 24, rmax: 48 * Math.max(1, scale), tau: 150, creep: 0, lobes: [] };

  const lastBurst = shells.reduce((m, s) => Math.max(m, s.burst), 0);
  const mergeStart = lastBurst + DIWALI.settleMs;
  const tEnd = mergeStart + DIWALI.mergeMs;

  const final = stars.map((d) => {
    const p = starPos(d, tEnd);
    const r = dotRadius(d, tEnd);
    return { x: p.x, y: p.y, born: 0, r0: r, rmax: r, tau: 1, creep: 0, lobes: [] };
  });
  final.push(ignition);
  const mergeK = Math.max(1, coverageScale(final, tEnd, w, h));
  return { shells, stars, ignition, scale, mergeStart, mergeK };
}

function makeDotSprite(color) {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const x = c.getContext("2d");
  if (!x) return c;
  x.fillStyle = color;
  x.beginPath();
  x.arc(size / 2, size / 2, size / 2 - 1, 0, Math.PI * 2);
  x.fill();
  return c;
}

/* ── Web Audio Synth ───────────────────────────────────────────────────── */

function createSound(enabled) {
  let ac = null;
  let master = null;
  let noise = null;

  function ensure() {
    if (!enabled()) return null;
    try {
      if (!ac) {
        const AC = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
        if (!AC) return null;
        ac = new AC();
        master = ac.createGain();
        master.gain.value = 0.4;
        const comp = ac.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.knee.value = 12;
        comp.ratio.value = 5;
        master.connect(comp);
        comp.connect(ac.destination);
        const len = ac.sampleRate * 2;
        noise = ac.createBuffer(1, len, ac.sampleRate);
        const data = noise.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      }
      if (ac.state === "suspended") void ac.resume();
      return ac;
    } catch {
      return null;
    }
  }

  function out(pan) {
    if (ac && typeof ac.createStereoPanner === "function") {
      try {
        const p = ac.createStereoPanner();
        p.pan.value = clamp(pan, -1, 1);
        p.connect(master);
        return p;
      } catch {
        return master;
      }
    }
    return master;
  }

  function noiseSource(when, offset, dur) {
    const s = ac.createBufferSource();
    s.buffer = noise;
    s.start(when, offset);
    s.stop(when + dur);
    return s;
  }

  function env(param, when, peak, attack, release) {
    param.setValueAtTime(0.0001, when);
    param.linearRampToValueAtTime(peak, when + attack);
    param.exponentialRampToValueAtTime(0.0001, when + attack + release);
  }

  return {
    unlock: ensure,
    launch(durS, pan) {
      const a = ensure();
      if (!a) return;
      try {
        const now = a.currentTime;
        const o = out(pan * 0.5);
        const osc = a.createOscillator();
        osc.type = "sine";
        osc.frequency.setValueAtTime(650, now);
        osc.frequency.exponentialRampToValueAtTime(2400, now + durS);
        const g = a.createGain();
        env(g.gain, now, 0.03, 0.05, durS);
        osc.connect(g).connect(o);
        osc.start(now);
        osc.stop(now + durS + 0.1);
      } catch {}
    },
    boom(pan, size, delayS) {
      const a = ensure();
      if (!a) return;
      try {
        const when = a.currentTime + delayS;
        const o = out(pan);
        const body = noiseSource(when, Math.random() * 0.6, 1.2);
        const lp = a.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(2400, when);
        lp.frequency.exponentialRampToValueAtTime(150, when + 0.8);
        const bg = a.createGain();
        env(bg.gain, when, 0.7 * size, 0.004, 1.0);
        body.connect(lp).connect(bg).connect(o);
      } catch {}
    },
    crackle(pan, delayS, count) {
      const a = ensure();
      if (!a) return;
      try {
        const hp = a.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.value = 2200;
        hp.connect(out(pan));
        for (let i = 0; i < count; i++) {
          const when = a.currentTime + delayS + rand(0.3, 0.8);
          const s = noiseSource(when, Math.random() * 1.5, 0.03);
          const g = a.createGain();
          env(g.gain, when, rand(0.1, 0.25), 0.002, 0.015);
          s.connect(g).connect(hp);
        }
      } catch {}
    },
    dispose() {
      try {
        void ac?.close?.().catch(noop);
      } catch {}
      ac = null;
    },
  };
}

/* ── Engine Factory ─────────────────────────────────────────────────────── */

export function createThemeSwitch({ root, button, fx, effect, sound: soundOn, onCommit }) {
  const reducedMotion =
    typeof window !== "undefined" && window.matchMedia
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : { matches: false };

  const supportsLinear =
    typeof CSS !== "undefined" && typeof CSS.supports === "function" && CSS.supports("transition-timing-function", "linear(0, 1)");
  const springEase = supportsLinear ? springLinear(SPRING_MS / 1000, 0.3) : EASE_OUT;
  const Sound = createSound(soundOn);

  let busy = false;
  let runId = 0;
  let destroyed = false;
  const cleanups = [];
  const layers = new Set();

  const currentTheme = () => (root.dataset.theme === "dark" ? "dark" : "light");
  const size = () => ({
    w: root.clientWidth || window.innerWidth,
    h: root.clientHeight || window.innerHeight,
  });

  function centreOf(el) {
    if (!el || !root) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const o = root.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return { x: r.left - o.left + r.width / 2, y: r.top - o.top + r.height / 2 };
  }

  function commit(next) {
    root.dataset.theme = next;
    if (button) {
      button.setAttribute("aria-label", `Chuyển sang nền ${next === "dark" ? "sáng" : "tối"}`);
    }
    onCommit(next);
  }

  function pressButton(depth) {
    if (!button || !button.animate) return Promise.resolve();
    try {
      const s = 1 - depth;
      const down = button.animate([{ transform: "scale(1)" }, { transform: `scale(${s})` }], {
        duration: 90,
        easing: EASE_OUT,
        fill: "forwards",
      });
      return finished(down).then(() => {
        const up = button.animate([{ transform: `scale(${s})` }, { transform: "scale(1)" }], {
          duration: SPRING_MS,
          easing: springEase,
          fill: "forwards",
        });
        down.cancel();
        return finished(up).then(() => up.cancel());
      });
    } catch {
      return Promise.resolve();
    }
  }

  function makeCanvas(className, over = false) {
    const { w, h } = size();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const canvas = document.createElement("canvas");
    canvas.className = className;
    canvas.style.position = "fixed";
    canvas.style.inset = "0";
    canvas.style.width = "100vw";
    canvas.style.height = "100vh";
    canvas.style.pointerEvents = "none";
    canvas.style.zIndex = over ? "100000" : "99998";
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    if (over && fx) fx.appendChild(canvas);
    else if (root) {
      root.appendChild(canvas);
      layers.add(canvas);
    }
    const ctx = canvas.getContext("2d");
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { canvas, ctx, w, h };
  }

  /* ─ droplet ─ */

  const DROP = {
    gravity: 3800,
    entryVelocity: 220,
    maxStretch: 0.2,
    stretchPerVelocity: 1 / 10000,
    w: 22,
    h: 30,
    squashMs: 200,
    floodDelayMs: 40,
    floodMs: 750,
    rippleMs: 800,
    rippleStaggerMs: 120,
  };

  let dropId = 0;
  function createDrop(color) {
    const el = document.createElement("div");
    el.className = "pts__drop";
    el.style.position = "fixed";
    el.style.zIndex = "100001";
    el.style.pointerEvents = "none";
    const body = "M12 0.5C12 0.5 2 12.6 2 21a10 10 0 0 0 20 0C22 12.6 12 0.5 12 0.5Z";
    const shade = `pts-drop-shade-${++dropId}`;
    el.innerHTML =
      '<svg viewBox="0 0 24 32" aria-hidden="true" style="width:22px;height:30px;">' +
      `<defs><linearGradient id="${shade}" x1="0" y1="0" x2="1" y2="1">` +
      '<stop offset="0.45" stop-color="#000" stop-opacity="0"/>' +
      '<stop offset="1" stop-color="#000" stop-opacity="0.25"/>' +
      "</linearGradient></defs>" +
      `<path d="${body}" fill="${color}"/>` +
      `<path d="${body}" fill="url(#${shade})" opacity="0.5"/>` +
      '<ellipse cx="8.2" cy="20" rx="2" ry="3.6" transform="rotate(18 8.2 20)" fill="#fff" opacity="0.35"/>' +
      "</svg>";
    return el;
  }

  function fallKeyframes(cy) {
    const distance = Math.max(10, cy + 8);
    const g = DROP.gravity;
    const v0 = DROP.entryVelocity;
    const T = (-v0 + Math.sqrt(v0 * v0 + 2 * g * distance)) / g;
    const frames = [];
    let lastSy = 1;
    for (let i = 0, steps = 30; i <= steps; i++) {
      const t = (T * i) / steps;
      const s = v0 * t + 0.5 * g * t * t;
      const sy = 1 + Math.min(DROP.maxStretch, (v0 + g * t) * DROP.stretchPerVelocity);
      const sx = 1 / Math.sqrt(sy);
      lastSy = sy;
      frames.push({ offset: i / steps, transform: `translateY(${(s - distance).toFixed(2)}px) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})` });
    }
    return { frames, durationMs: T * 1000, impactScaleY: lastSy };
  }

  function squash(drop, sy) {
    return drop.animate(
      [
        { transform: `translateY(0) scale(${1 / Math.sqrt(sy)}, ${sy})`, opacity: 1 },
        { transform: "translateY(0) scale(1.55, 0.5)", opacity: 1, offset: 0.3 },
        { transform: "translateY(0) scale(2.4, 0.12)", opacity: 0 },
      ],
      { duration: DROP.squashMs, easing: EASE_OUT, fill: "forwards" },
    );
  }

  function ripples(cx, cy, color) {
    const all = [];
    for (let i = 0; i < 2; i++) {
      const ring = document.createElement("div");
      ring.className = "pts__ripple";
      ring.style.position = "fixed";
      ring.style.zIndex = "100000";
      ring.style.pointerEvents = "none";
      ring.style.left = `${cx}px`;
      ring.style.top = `${cy}px`;
      ring.style.color = color;
      if (fx) fx.appendChild(ring);
      all.push(
        finished(
          ring.animate([{ transform: "scale(1.1)", opacity: 1 }, { transform: `scale(${5 + i * 2.5})`, opacity: 0 }], {
            duration: DROP.rippleMs,
            delay: i * DROP.rippleStaggerMs,
            easing: EASE_OUT,
            fill: "both",
          }),
        ),
      );
    }
    return Promise.all(all);
  }

  function circleFlood(next, cx, cy, id) {
    const { w, h } = size();
    const R = Math.ceil(Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy))) + 20;
    const overlay = document.createElement("div");
    overlay.className = "pts__flood";
    overlay.style.position = "fixed";
    overlay.style.inset = "0";
    overlay.style.width = "100vw";
    overlay.style.height = "100vh";
    overlay.style.zIndex = "99997";
    overlay.style.pointerEvents = "none";
    overlay.style.background = THEMES[next].bg;
    if (root) {
      root.appendChild(overlay);
      layers.add(overlay);
    }
    const anim = overlay.animate(
      { clipPath: [`circle(0px at ${cx}px ${cy}px)`, `circle(${R}px at ${cx}px ${cy}px)`] },
      { duration: DROP.floodMs, easing: EASE_DRAWER, fill: "forwards" },
    );
    return finished(anim).then(() => {
      if (id !== runId) return;
      commit(next);
    });
  }

  function effectDroplet(next, id) {
    const c = centreOf(button);
    const drop = createDrop(THEMES[next].bg);
    drop.style.left = `${c.x - DROP.w / 2}px`;
    drop.style.top = `${c.y - DROP.h}px`;
    if (fx) fx.appendChild(drop);
    const k = fallKeyframes(c.y);
    const fall = drop.animate(k.frames, { duration: k.durationMs, easing: "linear", fill: "forwards" });
    return finished(fall).then(() => {
      if (id !== runId) return;
      const effects = Promise.all([finished(squash(drop, k.impactScaleY)), pressButton(0.08), ripples(c.x, c.y, THEMES[next].ring)]);
      const flood = wait(DROP.floodDelayMs).then(() => (id === runId ? circleFlood(next, c.x, c.y, id) : undefined));
      return Promise.all([effects, flood]).then(noop);
    });
  }

  /* ─ rain ─ */

  function stratified(n, w, h) {
    const cols = Math.max(1, Math.round(Math.sqrt((n * w) / h)));
    const rows = Math.max(1, Math.ceil(n / cols));
    const cells = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push([c, r]);
    for (let i = cells.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [cells[i], cells[j]] = [cells[j], cells[i]];
    }
    const cw = w / cols;
    const ch = h / rows;
    return cells.slice(0, n).map(([c, r]) => ({ x: (c + Math.random()) * cw, y: (r + Math.random()) * ch }));
  }

  function makeSpot(d, scale) {
    const lobes = [];
    const nl = 3 + ((Math.random() * 3) | 0);
    for (let l = 0; l < nl; l++) {
      const a = rand(0, Math.PI * 2);
      const off = rand(0.55, 0.85);
      lobes.push({ dx: Math.cos(a) * off, dy: Math.sin(a) * off, s: rand(0.28, 0.46) });
    }
    return {
      x: d.landX,
      y: d.landY,
      born: d.land,
      lobes,
      r0: 2 + 3 * d.z,
      rmax: (d.hero ? 64 : 12 + 40 * d.z) * scale * rand(0.9, 1.15),
    };
  }

  function planRain(w, h) {
    const tan = Math.tan((RAIN.windDeg * Math.PI) / 180);
    const nP = clamp(Math.round((w * h) / RAIN.puddleArea), RAIN.minPuddles, RAIN.maxPuddles);
    const nA = Math.round(nP * RAIN.ambientRatio);
    const scale = clamp(Math.sqrt((w * h) / (1280 * 800)), 0.75, 1.35);
    const drops = [];

    const makeDrop = (z, landX, landY, puddle) => {
      const speed = 1300 + 1500 * z;
      const len = (16 + 40 * z) * scale;
      const y0 = -len - rand(0, 80);
      const spawn = RAIN.spawnMs * Math.sqrt(Math.random());
      return {
        z,
        speed,
        len,
        width: 0.8 + 1.4 * z,
        alpha: 0.3 + 0.6 * z,
        x0: landX - tan * (landY - y0),
        y0,
        landX,
        landY,
        spawn,
        land: spawn + ((landY - y0) / speed) * 1000,
        puddle,
        landed: false,
      };
    };

    for (const p of stratified(nP, w, h)) drops.push(makeDrop(rand(0.55, 1), p.x, p.y, true));
    for (let i = 0; i < nA; i++) drops.push(makeDrop(rand(0.1, 0.5), rand(-0.05, 1.05) * w, rand(0.05, 1.02) * h, false));

    const c = centreOf(button);
    const hero = makeDrop(1, c.x, c.y, true);
    const travel = ((c.y - hero.y0) / hero.speed) * 1000;
    hero.land = Math.max(travel + 40, RAIN.spawnMs * 0.55 + travel * 0.5);
    hero.spawn = hero.land - travel;
    hero.hero = true;
    drops.push(hero);

    let lastLand = 0;
    const spots = [];
    for (const d of drops) {
      if (!d.puddle) continue;
      if (d.land > lastLand) lastLand = d.land;
      d.spot = makeSpot(d, scale);
      spots.push(d.spot);
    }
    const mergeStart = lastLand + 40;
    const mergeK = Math.max(1, coverageScale(spots, mergeStart + RAIN.mergeMs, w, h));
    return { drops, tan, scale, mergeStart, mergeK };
  }

  function paintSpots(c, w, h, spots, t, k, color) {
    c.clearRect(0, 0, w, h);
    c.fillStyle = color;
    c.beginPath();
    for (const p of spots) {
      const r = puddleBase(p, t) * k;
      c.moveTo(p.x + r, p.y);
      c.arc(p.x, p.y, r, 0, Math.PI * 2);
      for (const lb of p.lobes) {
        const lx = p.x + lb.dx * r;
        const ly = p.y + lb.dy * r;
        const lr = r * lb.s;
        c.moveTo(lx + lr, ly);
        c.arc(lx, ly, lr, 0, Math.PI * 2);
      }
    }
    c.fill("nonzero");
  }

  function effectRain(next, id) {
    const color = THEMES[next].bg;
    const wet = makeCanvas("pts__layer", false);
    const sky = makeCanvas("pts__layer", true);
    const { w, h, ctx } = sky;
    const wctx = wet.ctx;
    const plan = planRain(w, h);
    const puddles = [];
    const splashes = [];
    const rings = [];
    const tilt = -Math.atan(plan.tan);

    const streak = ctx.createLinearGradient(0, -1, 0, 0);
    streak.addColorStop(0, transparentOf(color));
    streak.addColorStop(1, color);
    let revealed = false;
    let revealedAt = 0;
    const t0 = performance.now();

    return new Promise((resolve) => {
      const land = (d) => {
        const { landX: x, landY: y } = d;
        if (d.puddle && d.spot) {
          puddles.push(d.spot);
          if (d.hero) void pressButton(0.05);
        }
        const n = Math.round(2 + d.z * 4);
        for (let j = 0; j < n; j++) {
          const ang = rand(-Math.PI * 0.92, -Math.PI * 0.08);
          const v = rand(60, 210) * (0.5 + d.z);
          splashes.push({ x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, r: rand(0.6, 1.2) * (0.6 + d.z), born: d.land, life: rand(200, 340) });
        }
        if (!d.puddle) rings.push({ x, y, born: d.land, rmax: (5 + 16 * d.z) * plan.scale, z: d.z });
      };

      const drawSky = (t) => {
        ctx.fillStyle = streak;
        for (const d of plan.drops) {
          if (d.landed || t < d.spawn) continue;
          const y = d.y0 + (d.speed * (t - d.spawn)) / 1000;
          const x = d.x0 + plan.tan * (y - d.y0);
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(tilt);
          ctx.scale(1, d.len);
          ctx.globalAlpha = d.alpha;
          ctx.fillRect(-d.width / 2, -1, d.width, 1);
          ctx.restore();
        }
        ctx.lineWidth = 1;
        ctx.strokeStyle = color;
        for (let r = rings.length - 1; r >= 0; r--) {
          const g = rings[r];
          const p = (t - g.born) / RAIN.rippleMs;
          if (p >= 1) {
            rings.splice(r, 1);
            continue;
          }
          const rad = 1 + g.rmax * easeOutCubic(p);
          ctx.globalAlpha = (1 - p) * (0.3 + 0.4 * g.z);
          ctx.beginPath();
          ctx.ellipse(g.x, g.y, rad, rad * 0.85, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = color;
        for (let s = splashes.length - 1; s >= 0; s--) {
          const sp = splashes[s];
          const age = t - sp.born;
          if (age >= sp.life) {
            splashes.splice(s, 1);
            continue;
          }
          const at = age / 1000;
          ctx.globalAlpha = 1 - age / sp.life;
          ctx.beginPath();
          ctx.arc(sp.x + sp.vx * at, sp.y + sp.vy * at + 0.5 * RAIN.splashGravity * at * at, sp.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      };

      const frame = (now) => {
        if (id !== runId) {
          resolve();
          return;
        }
        const t = now - t0;
        for (const d of plan.drops) {
          if (!d.landed && t >= d.land) {
            d.landed = true;
            land(d);
          }
        }
        let k = 1;
        if (t >= plan.mergeStart && !revealed) {
          const p = clamp((t - plan.mergeStart) / RAIN.mergeMs, 0, 1);
          k = 1 + (plan.mergeK - 1) * easeInOutCubic(p);
          if (p >= 1) {
            revealed = true;
            revealedAt = t;
            commit(next);
            wet.canvas.remove();
            layers.delete(wet.canvas);
          }
        }
        if (!revealed) paintSpots(wctx, w, h, puddles, t, k, color);
        ctx.clearRect(0, 0, w, h);
        drawSky(t);
        if (revealed && t - revealedAt > RAIN.tailMs) {
          resolve();
          return;
        }
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
  }

  /* ─ diwali ─ */

  let preplanned = null;

  function prepare() {
    if (busy || destroyed || effect() !== "diwali" || reducedMotion.matches) return;
    Sound.unlock();
    try {
      const { w, h } = size();
      const o = centreOf(button);
      preplanned = { w, h, x: o.x, y: o.y, plan: planDiwali(w, h, o) };
    } catch {
      preplanned = null;
    }
  }

  function takePlan(w, h, origin) {
    const pre = preplanned;
    preplanned = null;
    if (pre && pre.w === w && pre.h === h && Math.abs(pre.x - origin.x) < 0.5 && Math.abs(pre.y - origin.y) < 0.5) return pre.plan;
    return planDiwali(w, h, origin);
  }

  function effectDiwali(next, id) {
    Sound.unlock();
    const color = THEMES[next].bg;
    const sky = makeCanvas("pts__layer", true);
    const wet = makeCanvas("pts__layer", false);
    const { w, h, ctx } = sky;
    const wctx = wet.ctx;
    const origin = centreOf(button);
    const plan = takePlan(w, h, origin);
    const dot = makeDotSprite(color);
    const live = [];
    const sparks = [];
    const rings = [];
    const t0 = performance.now();
    let last = 0;
    void pressButton(0.06);

    const rocketPos = (s, t) => {
      const p = clamp((t - s.launch) / s.flight, 0, 1);
      const e = 1 - (1 - p) * (1 - p);
      const dx = s.tx - s.x0;
      const dy = s.ty - s.y0;
      const len = Math.hypot(dx, dy) || 1;
      const bow = Math.sin(Math.PI * e) * s.curve;
      return { x: s.x0 + dx * e - (dy / len) * bow, y: s.y0 + dy * e + (dx / len) * bow };
    };

    return new Promise((resolve) => {
      const burst = (s) => {
        live.push(...s.stars);
        rings.push({ x: s.tx, y: s.ty, born: s.burst, r: 46 * plan.scale });
        const pan = (s.tx / w) * 2 - 1;
        const delay = 0.04 + rand(0, 0.06);
        Sound.boom(pan, s.kind === "ring" ? 0.8 : 1, delay);
        if (s.crackle) Sound.crackle(pan, delay, 18);
      };

      const paintParticles = (t, k) => {
        wctx.clearRect(0, 0, w, h);
        wctx.fillStyle = color;
        wctx.beginPath();
        const ig = plan.ignition;
        const ir = puddleBase(ig, t) * k;
        wctx.moveTo(ig.x + ir, ig.y);
        wctx.arc(ig.x, ig.y, ir, 0, Math.PI * 2);
        wctx.fill();

        const K = DIWALI.dragK;
        const gk = DIWALI.gravity / K;
        const tau = DIWALI.bloomTauMs;
        const streaks = k === 1;
        if (streaks) {
          wctx.strokeStyle = color;
          wctx.lineCap = "round";
          wctx.lineWidth = 2 * Math.min(1.3, plan.scale + 0.2);
          wctx.beginPath();
        }
        for (const d of live) {
          const ageMs = t - d.born;
          if (ageMs < 0) continue;
          const age = ageMs / 1000;
          const f = Math.exp(-K * age);
          const e = 1 - f;
          const x = d.x0 + (d.vx / K) * e;
          const y = d.y0 + gk * age + ((d.vy - gk) * e) / K;
          const r = (d.r0 + (d.rmax - d.r0) * (1 - Math.exp(-ageMs / tau))) * k;
          wctx.drawImage(dot, x - r, y - r, r * 2, r * 2);
          if (streaks) {
            const vx = d.vx * f;
            const vy = gk + (d.vy - gk) * f;
            if (vx * vx + vy * vy >= 6400) {
              wctx.moveTo(x - vx * 0.04, y - vy * 0.04);
              wctx.lineTo(x, y);
            }
          }
        }
        if (streaks) wctx.stroke();
      };

      const drawRockets = (t, dt) => {
        ctx.fillStyle = color;
        for (const s of plan.shells) {
          if (!s.launched || s.burstDone) continue;
          const r = rocketPos(s, t);
          s.sparkDebt += DIWALI.trailSparksPerS * dt;
          const prev = s.prevPos ?? r;
          while (s.sparkDebt >= 1) {
            s.sparkDebt -= 1;
            const f = Math.random();
            sparks.push({
              x: prev.x + (r.x - prev.x) * f + rand(-1, 1),
              y: prev.y + (r.y - prev.y) * f + rand(-1, 1),
              vx: rand(-25, 25),
              vy: rand(15, 60),
              born: t,
              life: rand(200, 380),
              size: rand(1, 2),
            });
          }
          s.prevPos = r;
          ctx.globalAlpha = 1;
          ctx.beginPath();
          ctx.arc(r.x, r.y, 2.6 * plan.scale, 0, Math.PI * 2);
          ctx.fill();
        }
      };

      const drawRings = (t) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        for (let i = rings.length - 1; i >= 0; i--) {
          const g = rings[i];
          const p = (t - g.born) / 260;
          if (p >= 1) {
            rings.splice(i, 1);
            continue;
          }
          ctx.globalAlpha = 1 - p;
          ctx.beginPath();
          ctx.arc(g.x, g.y, g.r * (0.3 + 0.7 * easeOutCubic(p)), 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      };

      const drawSparks = (t, dt) => {
        ctx.fillStyle = color;
        for (let i = sparks.length - 1; i >= 0; i--) {
          const sp = sparks[i];
          const age = t - sp.born;
          if (age >= sp.life) {
            sparks.splice(i, 1);
            continue;
          }
          sp.vy += 220 * dt;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          ctx.globalAlpha = 1 - age / sp.life;
          ctx.fillRect(sp.x - sp.size / 2, sp.y - sp.size / 2, sp.size, sp.size);
        }
        ctx.globalAlpha = 1;
      };

      const frame = (now) => {
        if (id !== runId) {
          resolve();
          return;
        }
        const t = now - t0;
        const dt = clamp((t - last) / 1000, 0, 0.05);
        last = t;
        for (const s of plan.shells) {
          if (!s.launched && t >= s.launch) {
            s.launched = true;
            Sound.launch(s.flight / 1000, (s.tx / w) * 2 - 1);
          }
          if (s.launched && !s.burstDone && t >= s.burst) {
            s.burstDone = true;
            burst(s);
          }
        }
        let k = 1;
        if (t >= plan.mergeStart) {
          const p = clamp((t - plan.mergeStart) / DIWALI.mergeMs, 0, 1);
          k = 1 + (plan.mergeK - 1) * easeInOutCubic(p);
          if (p >= 1) {
            commit(next);
            resolve();
            return;
          }
        }
        paintParticles(t, k);
        ctx.clearRect(0, 0, w, h);
        drawRockets(t, dt);
        drawRings(t);
        drawSparks(t, dt);
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
  }

  /* ─ core ─ */

  const EFFECTS = {
    droplet: effectDroplet,
    rain: effectRain,
    diwali: effectDiwali,
  };

  function cleanup() {
    cleanups.splice(0).forEach((fn) => {
      try {
        fn();
      } catch {}
    });
    if (fx) fx.replaceChildren();
    layers.forEach((el) => {
      try {
        el.remove();
      } catch {}
    });
    layers.clear();
    if (button) {
      try {
        button.getAnimations().forEach((a) => a.cancel());
      } catch {}
    }
  }

  function toggle() {
    if (busy || destroyed) return;
    busy = true;
    const id = ++runId;
    const next = currentTheme() === "dark" ? "light" : "dark";

    const instant = reducedMotion.matches || (typeof document !== 'undefined' && document.visibilityState !== "visible");
    let run;
    try {
      run = instant ? Promise.resolve(commit(next)) : EFFECTS[effect()](next, id);
    } catch (err) {
      console.warn('[ThemeSwitch] Fallback instant commit:', err);
      commit(next);
      run = Promise.resolve();
    }

    let watchdog = 0;
    const guard = new Promise((resolve) => {
      watchdog = window.setTimeout(() => {
        runId++;
        resolve();
      }, WATCHDOG_MS);
    });

    Promise.race([run, guard])
      .catch((err) => console.error("[ThemeSwitch]", err))
      .then(() => {
        window.clearTimeout(watchdog);
        if (destroyed) return;
        if (currentTheme() !== next) commit(next);
        cleanup();
        busy = false;
      });
  }

  const onPointerDown = () => prepare();
  if (button) {
    button.addEventListener("pointerdown", onPointerDown);
    button.addEventListener("click", toggle);
  }

  return {
    toggle,
    prepare,
    busy: () => busy,
    destroy() {
      destroyed = true;
      runId++;
      if (button) {
        button.removeEventListener("pointerdown", onPointerDown);
        button.removeEventListener("click", toggle);
      }
      cleanup();
      Sound.dispose();
    },
  };
}
