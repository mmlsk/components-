/*!
 * Weather Kit — core
 * Base element, unit system, theme tokens, shared animation ticker,
 * formatting + meteorological helpers. Zero dependencies.
 */

/* ------------------------------------------------------------------ */
/* Units                                                              */
/* ------------------------------------------------------------------ */
export const units = { temp: 'c', speed: 'kmh', pressure: 'hpa', distance: 'km', precip: 'mm' };
export const PRESETS = {
  metric: { temp: 'c', speed: 'kmh', pressure: 'hpa', distance: 'km', precip: 'mm' },
  imperial: { temp: 'f', speed: 'mph', pressure: 'inhg', distance: 'mi', precip: 'in' },
};
/** Change units globally. Every Weather Kit element re-formats itself. */
export function setUnits(next) {
  Object.assign(units, typeof next === 'string' ? PRESETS[next] : next);
  document.dispatchEvent(new CustomEvent('wk-units', { detail: { ...units } }));
}

export const cToF = (c) => c * 9 / 5 + 32;
export const fToC = (f) => (f - 32) * 5 / 9;
export const fmt = {
  temp: (c, u = units.temp) => (c == null || isNaN(c) ? '–' : Math.round(u === 'f' ? cToF(c) : c)),
  tempUnit: (u = units.temp) => (u === 'f' ? '°F' : '°C'),
  speed: (k, u = units.speed) => (k == null ? '–' : u === 'mph' ? Math.round(k * 0.621371) : u === 'ms' ? (k / 3.6).toFixed(1) : u === 'kn' ? Math.round(k * 0.539957) : Math.round(k)),
  speedUnit: (u = units.speed) => ({ kmh: 'km/h', mph: 'mph', ms: 'm/s', kn: 'kn' }[u]),
  pressure: (h, u = units.pressure) => (h == null ? '–' : u === 'inhg' ? (h * 0.02953).toFixed(2) : u === 'mmhg' ? Math.round(h * 0.750062) : Math.round(h)),
  pressureUnit: (u = units.pressure) => ({ hpa: 'hPa', inhg: 'inHg', mmhg: 'mmHg' }[u]),
  distance: (k, u = units.distance) => (k == null ? '–' : u === 'mi' ? +(k * 0.621371).toFixed(k < 10 ? 1 : 0) : +k.toFixed(k < 10 ? 1 : 0)),
  distanceUnit: (u = units.distance) => u,
  precip: (mm, u = units.precip) => (mm == null ? '–' : u === 'in' ? (mm * 0.03937).toFixed(2) : +mm.toFixed(1)),
  precipUnit: (u = units.precip) => u,
};

/* ------------------------------------------------------------------ */
/* Conditions                                                         */
/* ------------------------------------------------------------------ */
export const CONDITIONS = {
  'clear': 'Clear', 'clear-night': 'Clear night', 'partly-cloudy': 'Partly cloudy',
  'partly-cloudy-night': 'Partly cloudy', 'cloudy': 'Cloudy', 'fog': 'Fog', 'drizzle': 'Drizzle',
  'rain': 'Rain', 'storm': 'Thunderstorm', 'snow': 'Snow', 'blizzard': 'Blizzard', 'hail': 'Hail',
  'wind': 'Windy', 'hurricane': 'Hurricane',
};
export const conditionLabel = (c) => CONDITIONS[c] || c || '';

/* ------------------------------------------------------------------ */
/* Meteorology / biometeorology                                       */
/* ------------------------------------------------------------------ */
/** Dew point, Magnus–Tetens (Alduchov & Eskridge coefficients). °C */
export function dewPoint(tC, rh) {
  const a = 17.62, b = 243.12;
  const g = Math.log(Math.max(rh, 1) / 100) + (a * tC) / (b + tC);
  return (b * g) / (a - g);
}
/** NWS heat index (Rothfusz regression + Steadman/adjustments). Input/Output °C */
export function heatIndex(tC, rh) {
  const T = cToF(tC), R = rh;
  let hi = 0.5 * (T + 61 + (T - 68) * 1.2 + R * 0.094);
  if ((hi + T) / 2 >= 80) {
    hi = -42.379 + 2.04901523 * T + 10.14333127 * R - 0.22475541 * T * R - 0.00683783 * T * T
      - 0.05481717 * R * R + 0.00122874 * T * T * R + 0.00085282 * T * R * R - 0.00000199 * T * T * R * R;
    if (R < 13 && T >= 80 && T <= 112) hi -= ((13 - R) / 4) * Math.sqrt((17 - Math.abs(T - 95)) / 17);
    else if (R > 85 && T >= 80 && T <= 87) hi += ((R - 85) / 10) * ((87 - T) / 5);
  }
  return fToC(hi);
}
/** NWS / Environment Canada wind chill (2001). °C, km/h */
export function windChill(tC, kmh) {
  const v = Math.pow(kmh, 0.16);
  return 13.12 + 0.6215 * tC - 11.37 * v + 0.3965 * tC * v;
}
/** Apparent temperature: wind chill when cold+windy, heat index when hot, otherwise air temp. */
export function feelsLike(tC, rh, kmh) {
  if (tC <= 10 && kmh > 4.8) return { value: windChill(tC, kmh), method: 'wind-chill' };
  if (tC >= 26.7 && rh >= 40) return { value: heatIndex(tC, rh), method: 'heat-index' };
  return { value: tC, method: 'air' };
}
/** Moon phase 0..1 (0 = new, .5 = full) for a date. */
export function moonPhase(date = new Date()) {
  const synodic = 29.530588853;
  const ref = Date.UTC(2000, 0, 6, 18, 14);
  const days = (date.getTime() - ref) / 86400000;
  return (((days / synodic) % 1) + 1) % 1;
}
export function compass(deg) {
  const d = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  return d[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16];
}
const TEMP_STOPS = [[-15, '#7c6cf2'], [-5, '#4f7cf7'], [5, '#38bdf8'], [13, '#5eead4'], [19, '#a3e635'], [25, '#facc15'], [31, '#fb923c'], [38, '#ef4444']];
/** Temperature → colour (°C) for range bars, curves, etc. */
export function tempColor(c) {
  if (c <= TEMP_STOPS[0][0]) return TEMP_STOPS[0][1];
  for (let i = 1; i < TEMP_STOPS.length; i++) {
    const [t1, c1] = TEMP_STOPS[i];
    if (c <= t1) { const [t0, c0] = TEMP_STOPS[i - 1]; return mix(c0, c1, (c - t0) / (t1 - t0)); }
  }
  return TEMP_STOPS[TEMP_STOPS.length - 1][1];
}

/* ------------------------------------------------------------------ */
/* Small utils                                                        */
/* ------------------------------------------------------------------ */
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const fract = (x) => x - Math.floor(x);
export function hexToRgb(h) {
  h = h.trim().replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function mix(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * clamp(t)).toString(16).padStart(2, '0')).join('');
}
export const parseHM = (s) => { if (!s) return null; const [h, m] = String(s).split(':').map(Number); return h * 60 + (m || 0); };
export const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ------------------------------------------------------------------ */
/* Shared animation ticker (one rAF for every animated element)       */
/* ------------------------------------------------------------------ */
export const Ticker = {
  subs: new Set(), raf: 0,
  add(fn) { this.subs.add(fn); if (!this.raf) this.raf = requestAnimationFrame(this.step); },
  remove(fn) { this.subs.delete(fn); },
  step: (ts) => {
    const T = Ticker; const t = ts / 1000;
    for (const fn of T.subs) fn(t);
    T.raf = T.subs.size ? requestAnimationFrame(T.step) : 0;
  },
};

/* ------------------------------------------------------------------ */
/* Theme tokens                                                       */
/* ------------------------------------------------------------------ */
export const THEME_CSS = `
:root{
  --wk-font: "Inter", "Manrope", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  --wk-bg:#060607; --wk-surface:#0e0e11; --wk-surface-2:#16161a;
  --wk-border:rgba(255,255,255,.08); --wk-border-strong:rgba(255,255,255,.22);
  --wk-fg:#f4f4f5; --wk-muted:#8b8b94; --wk-faint:rgba(255,255,255,.08);
  --wk-radius:24px; --wk-pad:24px; --wk-shadow:0 30px 80px -40px rgba(0,0,0,.8);
  --wk-cloud-lo:#2a2a31; --wk-cloud-hi:#ffffff;
  --wk-sun-lo:#7a2e05; --wk-sun-hi:#ffd23f;
  --wk-moon-lo:#6b2a06; --wk-moon-hi:#ffcf3a;
  --wk-rain-lo:#0b2a66; --wk-rain-hi:#4f8dff;
  --wk-snow-lo:#2b3b55; --wk-snow-hi:#e8f1ff;
  --wk-bolt-lo:#6b4a00; --wk-bolt-hi:#ffe14d;
  --wk-good:#22c55e; --wk-warn:#f59e0b; --wk-bad:#ef4444; --wk-info:#4f8dff;
}
.wk-light,[data-wk-theme="light"]{
  --wk-bg:#f3f3f1; --wk-surface:#ffffff; --wk-surface-2:#f4f4f2;
  --wk-border:rgba(0,0,0,.08); --wk-border-strong:rgba(0,0,0,.2);
  --wk-fg:#111113; --wk-muted:#71717a; --wk-faint:rgba(0,0,0,.07);
  --wk-shadow:0 30px 60px -40px rgba(0,0,0,.35);
  --wk-cloud-lo:#c9ccd4; --wk-cloud-hi:#3b3d45;
  --wk-snow-lo:#a9bad6; --wk-snow-hi:#4b6b9c;
}`;
let themeInjected = false;
export function injectTheme() {
  if (themeInjected || typeof document === 'undefined') return;
  themeInjected = true;
  const s = document.createElement('style');
  s.setAttribute('data-weather-kit', '');
  s.textContent = THEME_CSS;
  document.head.prepend(s);
}
/** Call after switching light/dark so canvas glyphs re-read their colours. */
export function refreshTheme() { document.dispatchEvent(new CustomEvent('wk-theme')); }

export const BASE_CSS = `
:host{display:inline-block;box-sizing:border-box;font-family:var(--wk-font);color:var(--wk-fg);-webkit-font-smoothing:antialiased;line-height:1.3}
:host([hidden]){display:none}
*,*::before,*::after{box-sizing:border-box}
.card{background:var(--wk-surface);border:1px solid var(--wk-border);border-radius:var(--wk-radius);padding:var(--wk-pad);box-shadow:var(--wk-shadow)}
.muted{color:var(--wk-muted)}
.label{font-size:13px;color:var(--wk-muted);letter-spacing:.01em}
.value{font-size:19px;font-variant-numeric:tabular-nums;letter-spacing:.04em}
.unit{font-size:12.5px;color:var(--wk-muted);margin-left:4px;letter-spacing:.02em}
.pill{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--wk-border-strong);border-radius:999px;padding:5px 12px;font-size:13.5px;font-variant-numeric:tabular-nums;letter-spacing:.04em;white-space:nowrap}
.title{font-size:15px;font-weight:600;letter-spacing:.005em}
.row{display:flex;align-items:center}
.between{justify-content:space-between}
.num{font-variant-numeric:tabular-nums}
svg{display:block;overflow:visible}
`;

/* ------------------------------------------------------------------ */
/* Base element                                                       */
/* ------------------------------------------------------------------ */
/** SSR-safe base (Node / Astro / Next server render) */
export const HTMLBase = typeof HTMLElement !== 'undefined' ? HTMLElement : class {};
const camel = (s) => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

export class WKElement extends HTMLBase {
  /** attribute name → 'string' | 'number' | 'bool' | 'json' */
  static props = {};
  static styles = '';
  /** re-render automatically when global units change */
  static unitAware = true;
  /** render template once, then call refresh() instead of re-rendering */
  static persistent = false;
  static get observedAttributes() { return Object.keys(this.props); }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._props = {};
    this._rendered = false;
  }
  connectedCallback() {
    injectTheme();
    for (const name of Object.keys(this.constructor.props)) {
      const k = camel(name);
      if (Object.prototype.hasOwnProperty.call(this, k)) { const v = this[k]; delete this[k]; this[k] = v; }
    }
    if (this.constructor.unitAware) {
      this._onUnits = () => this.update();
      document.addEventListener('wk-units', this._onUnits);
    }
    this.update();
    this.mounted?.();
  }
  disconnectedCallback() {
    if (this._onUnits) document.removeEventListener('wk-units', this._onUnits);
    this.unmounted?.();
  }
  attributeChangedCallback() { if (this.isConnected) this._queue(); }
  _queue() {
    if (this._q) return;
    this._q = true;
    queueMicrotask(() => { this._q = false; if (this.isConnected) this.update(); });
  }
  /** read a prop (JS property wins over attribute) */
  p(name, def) {
    if (name in this._props && this._props[name] !== undefined) return this._props[name];
    const type = this.constructor.props[name];
    const a = this.getAttribute(name);
    if (a === null) return def;
    if (type === 'number') { const n = parseFloat(a); return isNaN(n) ? def : n; }
    if (type === 'bool') return a !== 'false';
    if (type === 'json') { try { return JSON.parse(a); } catch { return def; } }
    return a;
  }
  update() {
    const C = this.constructor;
    if (C.persistent && this._rendered) { this.refresh?.(); return; }
    this.shadowRoot.innerHTML = `<style>${BASE_CSS}${C.styles}</style>${this.template()}`;
    this._rendered = true;
    this.afterRender?.();
    if (C.persistent) this.refresh?.();
  }
  template() { return ''; }
  $(sel) { return this.shadowRoot.querySelector(sel); }
  emit(name, detail) { this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true })); }
}

/** Register a custom element and expose its props as JS properties. */
export function define(tag, cls) {
  for (const name of Object.keys(cls.props)) {
    const k = camel(name);
    if (k in cls.prototype) continue;
    Object.defineProperty(cls.prototype, k, {
      get() { return this.p(name); },
      set(v) { this._props[name] = v; this._queue?.(); },
      configurable: true,
    });
  }
  if (typeof customElements !== 'undefined' && !customElements.get(tag)) customElements.define(tag, cls);
  return cls;
}
