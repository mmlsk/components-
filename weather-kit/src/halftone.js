/*!
 * Weather Kit — halftone engine
 * Samples a shading field on a square dot grid and paints it as
 * colour-ramped dots (one Path2D per colour bucket → fast).
 */
import { mix, hash, fract, clamp } from './core.js';

const RAMP_KEYS = ['cloud', 'sun', 'moon', 'rain', 'snow', 'bolt'];
const BUCKETS = 9;

export class HalftoneRenderer {
  constructor(canvas, host) {
    this.canvas = canvas; this.host = host;
    this.ctx = canvas.getContext('2d');
    this.w = 0; this.h = 0; this.ramps = {};
  }
  resize(w, h) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.w = w; this.h = h;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  readColors() {
    const cs = getComputedStyle(this.host);
    for (const k of RAMP_KEYS) {
      const lo = cs.getPropertyValue(`--wk-${k}-lo`).trim() || '#333333';
      const hi = cs.getPropertyValue(`--wk-${k}-hi`).trim() || '#ffffff';
      this.ramps[k] = Array.from({ length: BUCKETS }, (_, i) => mix(lo, hi, Math.pow(i / (BUCKETS - 1), 0.85)));
    }
  }
  /**
   * @param field (u, v, t) => [intensity 0..1, rampKey] | null ; u,v in ~[-1,1], y down
   */
  draw(field, t, { pitch = 4, scale = 1.1, dot = 0.92, minSize = 0.38 } = {}) {
    const { ctx, w, h } = this;
    ctx.clearRect(0, 0, w, h);
    if (!this.ramps.cloud) this.readColors();
    const cols = Math.floor(w / pitch), rows = Math.floor(h / pitch);
    const ox = (w - cols * pitch) / 2, oy = (h - rows * pitch) / 2;
    const half = Math.min(w, h) / 2;
    const paths = new Map();
    for (let r = 0; r < rows; r++) {
      const y = oy + (r + 0.5) * pitch;
      const v = ((y - h / 2) / half) * scale;
      for (let c = 0; c < cols; c++) {
        const x = ox + (c + 0.5) * pitch;
        const u = ((x - w / 2) / half) * scale;
        const res = field(u, v, t);
        if (!res) continue;
        let [i, key] = res;
        if (!(i > 0.035)) continue;
        i = Math.min(1, i);
        const rad = pitch * 0.5 * dot * (minSize + (1 - minSize) * Math.sqrt(i));
        const id = key + ((i * (BUCKETS - 1)) | 0);
        let p = paths.get(id);
        if (!p) { p = new Path2D(); paths.set(id, p); }
        p.moveTo(x + rad, y); p.arc(x, y, rad, 0, 6.2832);
      }
    }
    for (const [id, p] of paths) {
      const key = id.replace(/\d+$/, ''), b = +id.slice(key.length);
      ctx.fillStyle = (this.ramps[key] || this.ramps.cloud)[b];
      ctx.fill(p);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Primitive shading fields                                           */
/* ------------------------------------------------------------------ */
const L = (() => { const x = -0.5, y = -0.62, z = 0.6, n = Math.hypot(x, y, z); return [x / n, y / n, z / n]; })();

/** shaded sphere → {h (height), s (lambert shade)} */
export function sphere(u, v, cx, cy, r) {
  const dx = (u - cx) / r, dy = (v - cy) / r, d2 = dx * dx + dy * dy;
  if (d2 >= 1) return null;
  const nz = Math.sqrt(1 - d2);
  const lam = Math.max(0, dx * L[0] + dy * L[1] + nz * L[2]);
  return { h: nz * r, s: 0.12 + 0.88 * Math.pow(lam, 1.15) };
}
const PUFFS = [[-0.44, 0.14, 0.28], [-0.14, -0.1, 0.4], [0.28, -0.02, 0.33], [0.54, 0.2, 0.22], [0.04, 0.2, 0.3], [-0.64, 0.26, 0.16]];
/** cumulus cloud from union of spheres with flat base */
export function cloud(u, v, cx, cy, s) {
  if (v > cy + 0.42 * s) return null;
  let best = null;
  for (let i = 0; i < PUFFS.length; i++) {
    const p = PUFFS[i];
    const r = sphere(u, v, cx + p[0] * s, cy + p[1] * s, p[2] * s);
    if (r && (!best || r.h > best.h)) best = r;
  }
  if (!best) return null;
  // soft darkening towards the flat base for volume
  const base = clamp(1 - (cy + 0.42 * s - v) / (0.25 * s));
  return best.s * (1 - 0.45 * base);
}
/** sun disc with rotating, breathing rays */
export function sun(u, v, cx, cy, r, t) {
  const s = sphere(u, v, cx, cy, r);
  if (s) return 0.25 + 0.75 * s.s;
  const dx = u - cx, dy = v - cy, d = Math.hypot(dx, dy);
  const end = r * (1.72 + 0.1 * Math.sin(t * 2));
  if (d < r * 1.28 || d > end) return null;
  const n = 8, seg = (Math.PI * 2) / n;
  let a = Math.atan2(dy, dx) - t * 0.22;
  a = ((a % seg) + seg) % seg - seg / 2;
  if (Math.abs(a) * d > r * 0.13) return null;
  return 0.95 - (d - r * 1.28) / (end - r * 1.28) * 0.5;
}
/** extruded crescent moon (light from upper-left, thickness on the right) */
export function moon(u, v, cx, cy, r) {
  const cutX = cx + 0.46 * r, cutY = cy - 0.3 * r, cutR = r * 0.82;
  const front = sphere(u, v, cx, cy, r);
  const inCut = (x, y) => (x - cutX) ** 2 + (y - cutY) ** 2 < cutR * cutR;
  if (front && !inCut(u, v)) return 0.3 + 0.7 * front.s;
  // extrusion: sample the face shifted toward lower-right
  for (let k = 1; k <= 3; k++) {
    const o = 0.035 * k * r * 2.2;
    const uu = u - o * 0.6, vv = v - o;
    if ((uu - cx) ** 2 + (vv - cy) ** 2 < r * r && !inCut(uu, vv)) return 0.22 - k * 0.03;
  }
  return null;
}
/** 4-point sparkle star */
export function sparkle(u, v, cx, cy, r, t, ph) {
  const dx = Math.abs(u - cx), dy = Math.abs(v - cy);
  if (dx > r || dy > r) return null;
  if (Math.sqrt(dx) + Math.sqrt(dy) > Math.sqrt(r)) return null;
  return 0.55 + 0.45 * Math.sin(t * 2.6 + ph);
}
/** falling streak drops */
export function drops(u, v, t, o) {
  const { x0 = -0.5, x1 = 0.5, y0 = 0.3, y1 = 0.95, n = 6, speed = 1.2, len = 0.14, w = 0.028, slant = 0.12, seed = 1 } = o;
  if (v < y0 - len || v > y1 + len) return null;
  for (let i = 0; i < n; i++) {
    const p = fract(t * speed + hash(i * 7.31 + seed));
    const y = y0 + (y1 - y0) * p;
    const x = x0 + (x1 - x0) * ((i + 0.5) / n) + (hash(i + seed * 3) - 0.5) * 0.08 - slant * p;
    const k = (v - y) / len;
    if (k < 0 || k > 1) continue;
    if (Math.abs(u - (x + slant * len * k * 0.5)) < w) return (1 - p * 0.65) * (0.55 + 0.45 * (1 - k));
  }
  return null;
}
/** snow flakes / hail balls */
export function flakes(u, v, t, o) {
  const { x0 = -0.5, x1 = 0.5, y0 = 0.3, y1 = 0.95, n = 6, speed = 0.35, r = 0.045, sway = 0.05, slant = 0, seed = 2, bounce = false } = o;
  for (let i = 0; i < n; i++) {
    let p = fract(t * speed + hash(i * 3.71 + seed));
    let y = y0 + (y1 - y0) * p;
    if (bounce) { // hail: fall then bounce
      const f = Math.min(p / 0.75, 1);
      y = y0 + (y1 - y0) * (p < 0.75 ? f * f : 1 - Math.sin(((p - 0.75) / 0.25) * Math.PI) * 0.18);
    }
    const x = x0 + (x1 - x0) * ((i + 0.5) / n) + Math.sin(t * 1.7 + i * 2.1) * sway - slant * p;
    const s = sphere(u, v, x, y, r);
    if (s) return (bounce ? s.s : 0.45 + 0.55 * s.s) * (p > 0.85 && !bounce ? (1 - p) / 0.15 : 1);
  }
  return null;
}
const BOLT = [[0.06, 0.12], [-0.17, 0.52], [-0.01, 0.52], [-0.12, 0.92], [0.22, 0.42], [0.05, 0.42], [0.17, 0.12]];
function inPoly(x, y, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
export function boltFlash(t) {
  const ph = fract(t / 3.4);
  return ph < 0.06 ? 1 : ph < 0.1 ? 0.25 : ph < 0.15 ? 0.9 : ph < 0.5 ? 0.18 : 0;
}

/* ------------------------------------------------------------------ */
/* Glyph scenes (front-most first)                                    */
/* ------------------------------------------------------------------ */
const STARS = [[0.36, -0.2, 0.15, 0], [0.6, -0.02, 0.1, 2], [0.42, 0.2, 0.12, 4]];
export const SCENES = {
  'clear': (u, v, t) => { const s = sun(u, v, 0, 0, 0.42, t); return s ? [s, 'sun'] : null; },
  'clear-night': (u, v, t) => {
    for (const [x, y, r, ph] of STARS) { const s = sparkle(u, v, x, y, r, t, ph); if (s) return [s, 'moon']; }
    const m = moon(u, v, -0.08, 0, 0.55); return m ? [m, 'moon'] : null;
  },
  'partly-cloudy': (u, v, t) => {
    const c = cloud(u, v, -0.1, 0.16, 0.95); if (c != null) return [c, 'cloud'];
    const s = sun(u, v, 0.26, -0.24, 0.3, t); return s ? [s, 'sun'] : null;
  },
  'partly-cloudy-night': (u, v, t) => {
    const c = cloud(u, v, -0.1, 0.18, 0.95); if (c != null) return [c, 'cloud'];
    const m = moon(u, v, 0.26, -0.24, 0.34); if (m) return [m, 'moon'];
    const s = sparkle(u, v, -0.44, -0.44, 0.13, t, 1); return s ? [s, 'moon'] : null;
  },
  'cloudy': (u, v, t) => {
    const c = cloud(u, v, -0.1 + Math.sin(t * 0.6) * 0.02, 0.18, 0.95); if (c != null) return [c, 'cloud'];
    const b = cloud(u, v, 0.28 - Math.sin(t * 0.6) * 0.02, -0.22, 0.62); return b != null ? [b * 0.55, 'cloud'] : null;
  },
  'fog': (u, v, t) => {
    for (let k = 0; k < 5; k++) {
      const y = -0.44 + k * 0.22;
      const a = -0.78 + (k % 2) * 0.16, b = 0.78 - ((k + 1) % 2) * 0.16;
      const xo = Math.sin(t * 0.7 + k * 1.3) * 0.06;
      if (u < a + xo || u > b + xo) continue;
      if (Math.abs(v - y - 0.025 * Math.sin(u * 5 + t * 1.4 + k)) < 0.052) {
        const edge = Math.min(u - a - xo, b + xo - u) / 0.2;
        return [(0.85 - k * 0.07) * clamp(edge, 0.25, 1), 'cloud'];
      }
    }
    return null;
  },
  'drizzle': (u, v, t) => {
    const c = cloud(u, v, 0, -0.16, 0.9); if (c != null) return [c, 'cloud'];
    const d = drops(u, v, t, { n: 4, len: 0.07, speed: 0.8, y0: 0.32, y1: 0.85, slant: 0.05 }); return d ? [d, 'rain'] : null;
  },
  'rain': (u, v, t) => {
    const c = cloud(u, v, 0, -0.18, 0.9); if (c != null) return [c, 'cloud'];
    const d = drops(u, v, t, { n: 6, len: 0.16, speed: 1.35 }); return d ? [d, 'rain'] : null;
  },
  'storm': (u, v, t) => {
    const f = boltFlash(t);
    if (f > 0.15 && inPoly(u, v, BOLT)) return [0.35 + 0.65 * f, 'bolt'];
    const c = cloud(u, v, 0, -0.2, 0.92); if (c != null) return [c * (0.62 + 0.3 * f), 'cloud'];
    const d = drops(u, v, t, { n: 4, len: 0.14, speed: 1.5, x0: -0.6, x1: 0.6, seed: 5 }); return d ? [d, 'rain'] : null;
  },
  'snow': (u, v, t) => {
    const c = cloud(u, v, 0, -0.18, 0.9); if (c != null) return [c, 'cloud'];
    const f = flakes(u, v, t, { n: 6 }); return f ? [f, 'snow'] : null;
  },
  'blizzard': (u, v, t) => {
    const c = cloud(u, v, 0.05, -0.22, 0.88); if (c != null) return [c, 'cloud'];
    const f = flakes(u, v, t, { n: 11, speed: 0.9, r: 0.036, slant: 0.5, x0: -0.3, x1: 0.95, sway: 0.02, seed: 7 }); if (f) return [f, 'snow'];
    for (let k = 0; k < 2; k++) {
      const y = 0.45 + k * 0.25;
      if (Math.abs(v - y - 0.04 * Math.sin(u * 4 - t * 3)) < 0.018 && fract(u * 0.9 - t * 1.2 + k * 0.5) < 0.45) return [0.45, 'snow'];
    }
    return null;
  },
  'hail': (u, v, t) => {
    const c = cloud(u, v, 0, -0.18, 0.9); if (c != null) return [c, 'cloud'];
    const f = flakes(u, v, t, { n: 5, speed: 0.55, r: 0.058, sway: 0, bounce: true, seed: 4 }); return f ? [f, 'snow'] : null;
  },
  'wind': (u, v, t) => {
    const lines = [[-0.32, 0.55, 0], [0.0, 0.78, 1.7], [0.32, 0.38, 3.1]];
    for (const [y0, end, ph] of lines) {
      if (u < -0.82 || u > end) continue;
      const y = y0 + 0.07 * Math.sin(u * 3.2 - t * 2.2 + ph);
      if (Math.abs(v - y) < 0.045) {
        const flow = 0.5 + 0.5 * Math.sin(u * 8 - t * 6 + ph);
        return [(0.35 + 0.65 * flow) * clamp((u + 0.82) / 0.3, 0.2, 1), 'cloud'];
      }
      // curl at the end of each line
      const cx = end - 0.08, cy = y0 - 0.09 + 0.07 * Math.sin(end * 3.2 - t * 2.2 + ph);
      const d = Math.hypot(u - cx, v - cy);
      if (Math.abs(d - 0.1) < 0.04 && (v > cy || u > cx)) return [0.8, 'cloud'];
    }
    return null;
  },
  'hurricane': (u, v, t) => {
    const r = Math.hypot(u, v);
    if (r > 0.88) return null;
    if (r < 0.09) return null;
    const a = Math.atan2(v, u);
    const arm = Math.cos(2 * (a + 2.6 * Math.log(r)) + t * 1.8);
    if (arm < 0.15) return null;
    return [Math.pow(arm, 0.8) * clamp((0.88 - r) / 0.3, 0, 1) * clamp((r - 0.09) / 0.12, 0, 1) * 0.95 + 0.05, 'cloud'];
  },
};

/** Halftone moon with true phase terminator (0 new → .5 full → 1 new) */
export function moonPhaseField(phase) {
  const a = phase * Math.PI * 2;
  const sx = Math.sin(a), sz = -Math.cos(a);
  const craters = [[-0.25, -0.2, 0.16], [0.22, 0.1, 0.12], [-0.05, 0.35, 0.1], [0.35, -0.3, 0.08], [-0.42, 0.18, 0.09]];
  return (u, v) => {
    const R = 0.8, dx = u / R, dy = v / R, d2 = dx * dx + dy * dy;
    if (d2 >= 1) return null;
    const nz = Math.sqrt(1 - d2);
    let lit = dx * sx + nz * sz;
    lit = clamp(lit * 4 + 0.15, 0, 1);
    let crater = 1;
    for (const [x, y, r] of craters) if ((dx - x) ** 2 + (dy - y) ** 2 < r * r) crater = 0.72;
    const limb = 0.55 + 0.45 * nz;
    const i = lit * crater * limb;
    return i > 0.06 ? [i, 'moon'] : [0.07 + 0.05 * limb, 'cloud'];
  };
}

/* ------------------------------------------------------------------ */
/* Full-bleed ambient fields (x in [0, aspect], y in [0, 1])          */
/* ------------------------------------------------------------------ */
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const s = (q) => q * q * (3 - 2 * q);
  const h = (a, b) => hash(a * 57.1 + b * 113.3);
  const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
  return a + (b - a) * s(xf) + (c - a) * s(yf) + (a - b - c + d) * s(xf) * s(yf);
}
const fbm = (x, y) => vnoise(x, y) * 0.6 + vnoise(x * 2.1, y * 2.1) * 0.3 + vnoise(x * 4.3, y * 4.3) * 0.1;

export function ambientField(condition, aspect) {
  const rain = (x, y, t, speed = 1.4, dens = 46, len = 0.09) => {
    const xs = x + y * 0.18; const col = Math.floor(xs * dens);
    if (hash(col * 1.7) > 0.55) return 0;
    const ph = fract(y * 1.1 - t * speed * (0.7 + hash(col) * 0.6) + hash(col * 9.1));
    return ph < len ? (1 - ph / len) : 0;
  };
  const snow = (x, y, t, speed = 0.06, cell = 0.07) => {
    const yy = y - t * speed, xx = x + Math.sin(t * 0.6 + y * 6) * 0.015;
    const cx = Math.floor(xx / cell), cy = Math.floor(yy / cell);
    const px = (cx + 0.2 + hash(cx * 3.1 + cy * 7.7) * 0.6) * cell, py = (cy + 0.2 + hash(cx * 5.3 + cy * 1.9) * 0.6) * cell;
    const d = Math.hypot(xx - px, yy - py);
    return hash(cx + cy * 13.7) > 0.45 && d < cell * 0.16 ? 1 - d / (cell * 0.16) * 0.5 : 0;
  };
  const clouds = (x, y, t, k = 0.45) => { const n = fbm(x * 2.2 + t * 0.04, y * 3 + t * 0.01); return clamp((n - k) / 0.35) * 0.7; };
  switch (condition) {
    case 'clear': return (x, y, t) => { const d = Math.hypot(x - aspect * 0.85, y - 0.05); const i = Math.pow(clamp(1 - d / 1.05), 2.2) * (0.85 + 0.15 * Math.sin(t * 0.8)); return i > 0.04 ? [i, 'sun'] : null; };
    case 'clear-night': case 'partly-cloudy-night': return (x, y, t) => { const sx = Math.floor(x * 30), sy = Math.floor(y * 30); const h1 = hash(sx * 7.1 + sy * 3.3); if (h1 > 0.93 && Math.hypot(x * 30 - sx - 0.5, y * 30 - sy - 0.5) < 0.3) return [0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 2 + h1 * 40)), 'moon']; const c = condition === 'partly-cloudy-night' ? clouds(x, y, t, 0.55) : 0; return c > 0.04 ? [c * 0.6, 'cloud'] : null; };
    case 'partly-cloudy': return (x, y, t) => { const c = clouds(x, y, t, 0.5); if (c > 0.04) return [c, 'cloud']; const d = Math.hypot(x - aspect * 0.85, y - 0.05); const i = Math.pow(clamp(1 - d / 0.9), 2.4) * 0.8; return i > 0.04 ? [i, 'sun'] : null; };
    case 'fog': return (x, y, t) => { const n = fbm(x * 1.4 + t * 0.06, y * 6); const i = clamp((n - 0.3) / 0.5) * (0.3 + y * 0.6); return i > 0.04 ? [i, 'cloud'] : null; };
    case 'drizzle': case 'rain': case 'storm': return (x, y, t) => {
      const r = rain(x, y, t, condition === 'drizzle' ? 0.8 : 1.5, condition === 'drizzle' ? 26 : 46, condition === 'drizzle' ? 0.05 : 0.1);
      if (r > 0.04) return [r * 0.9, 'rain'];
      const f = condition === 'storm' ? boltFlash(t) : 0;
      const c = clouds(x, y, t, 0.5) * (0.5 + f * 0.8) + (f > 0.8 ? 0.12 : 0);
      return c > 0.04 ? [c, 'cloud'] : null;
    };
    case 'snow': case 'blizzard': case 'hail': return (x, y, t) => {
      const s = snow(condition === 'blizzard' ? x + t * 0.25 : x, y, t, condition === 'blizzard' ? 0.18 : condition === 'hail' ? 0.4 : 0.06);
      if (s > 0.04) return [s, 'snow'];
      const c = clouds(x, y, t, 0.55) * 0.6; return c > 0.04 ? [c, 'cloud'] : null;
    };
    case 'wind': case 'hurricane': return (x, y, t) => { const n = fbm(x * 1.2 - t * 0.5, y * 7); const s = clamp((n - 0.5) / 0.3) * 0.7; return s > 0.04 ? [s, 'cloud'] : null; };
    default: return (x, y, t) => { const c = clouds(x, y, t); return c > 0.04 ? [c, 'cloud'] : null; };
  }
}
