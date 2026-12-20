/*!
 * Weather Kit — canvas glyph components
 */
import { WKElement, define, Ticker, units, setUnits, fmt, reducedMotion, conditionLabel, moonPhase, esc, injectTheme, HTMLBase } from '../core.js';
import { HalftoneRenderer, SCENES, moonPhaseField, ambientField } from '../halftone.js';

/** Mixin-ish helper: visibility-aware animation loop */
function animate(el, draw, { fps = 60 } = {}) {
  let visible = true, last = 0;
  const tick = (t) => { if (fps < 60 && t - last < 1 / fps) return; last = t; draw(t); };
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !el._static) Ticker.add(tick); else Ticker.remove(tick);
  });
  io.observe(el);
  return {
    start() { if (visible) Ticker.add(tick); },
    stop() { Ticker.remove(tick); },
    destroy() { Ticker.remove(tick); io.disconnect(); },
  };
}

/* ================================================================== */
/* 02 · <wk-halftone-icon>  animated 3D halftone condition glyph        */
/* ================================================================== */
export class WkHalftoneIcon extends WKElement {
  static props = { condition: 'string', size: 'number', pitch: 'number', static: 'bool', label: 'string' };
  static persistent = true;
  static unitAware = false;
  static styles = `:host{display:inline-block;line-height:0;vertical-align:middle}canvas{display:block}`;
  template() { return `<canvas part="canvas" role="img"></canvas>`; }
  mounted() {
    this.r = new HalftoneRenderer(this.$('canvas'), this);
    this.loop = animate(this, (t) => this.draw(t));
    this._theme = () => { this.r.readColors(); this.draw(this._t || 1.2); };
    document.addEventListener('wk-theme', this._theme);
    this.refresh();
  }
  unmounted() { this.loop?.destroy(); document.removeEventListener('wk-theme', this._theme); }
  refresh() {
    if (!this.r) return;
    const size = this.p('size', 120);
    if (size !== this.r.w) this.r.resize(size, size);
    const cond = this.p('condition', 'partly-cloudy');
    this.scene = SCENES[cond] || SCENES.cloudy;
    this.$('canvas').setAttribute('aria-label', this.p('label', conditionLabel(cond)));
    this._static = this.p('static', false) || reducedMotion();
    if (this._static) { this.loop.stop(); this.draw(1.2); } else this.loop.start();
  }
  draw(t) {
    this._t = t;
    const size = this.r.w;
    const pitch = this.p('pitch', size >= 100 ? size / 50 : Math.max(1.25, size / 27));
    this.r.draw(this.scene, t, { pitch, scale: size >= 100 ? 0.95 : 0.9, minSize: size >= 100 ? 0.38 : 0.55 });
  }
}
define('wk-halftone-icon', WkHalftoneIcon);

/* ================================================================== */
/* 03 · <wk-dot-temp>  dot-matrix temperature that pours into °F        */
/* ================================================================== */
const FONT = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  '-': ['00000', '00000', '00000', '01110', '00000', '00000', '00000'],
};
const easeOutBounce = (x) => { const n = 7.5625, d = 2.75; if (x < 1 / d) return n * x * x; if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75; if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375; return n * (x -= 2.625 / d) * x + 0.984375; };
const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

export class WkDotTemp extends WKElement {
  static props = { value: 'number', unit: 'string', dot: 'number', interactive: 'bool', color: 'string' };
  static persistent = true;
  static styles = `
    :host{display:inline-flex;align-items:flex-start;gap:6px;line-height:0;color:var(--wk-fg)}
    canvas{display:block}
    :host([interactive]:not([interactive="false"])) canvas,button{cursor:pointer}
    button{all:unset;font:400 22px/1 var(--wk-font);color:var(--wk-muted);margin-top:-6px;cursor:pointer;transition:color .2s}
    button:hover{color:var(--wk-fg)}
    button:focus-visible{outline:2px solid var(--wk-info);outline-offset:3px;border-radius:4px}`;
  template() { return `<canvas part="canvas" role="img"></canvas><button part="unit" type="button"></button>`; }
  mounted() {
    this.cv = this.$('canvas'); this.ctx = this.cv.getContext('2d'); this.parts = [];
    const toggle = () => { if (!this.p('interactive', true) || this.p('unit')) return; setUnits({ temp: units.temp === 'c' ? 'f' : 'c' }); };
    this.cv.addEventListener('click', toggle);
    this.$('button').addEventListener('click', toggle);
    this._tick = (t) => this.frame(t);
    this.refresh();
  }
  unmounted() { Ticker.remove(this._tick); }
  targets(str, pitch) {
    const pts = []; let cx = 0;
    for (const ch of str) {
      const g = FONT[ch]; if (!g) { cx += 4 * pitch; continue; }
      g.forEach((row, ry) => [...row].forEach((b, rx) => {
        if (b !== '1') return;
        for (let sy = 0; sy < 2; sy++) for (let sx = 0; sx < 2; sx++) pts.push({ x: cx + (rx * 2 + sx + 0.5) * pitch, y: (ry * 2 + sy + 0.5) * pitch });
      }));
      cx += 12 * pitch;
    }
    return { pts, w: Math.max(cx - 2 * pitch, pitch) };
  }
  refresh() {
    if (!this.ctx) return;
    const u = this.p('unit') || units.temp;
    const str = String(fmt.temp(this.p('value', 0), u));
    const btn = this.$('button');
    btn.textContent = u === 'f' ? '°F' : '°C';
    btn.setAttribute('aria-label', `Showing ${u === 'f' ? 'Fahrenheit' : 'Celsius'}; switch units`);
    this.cv.setAttribute('aria-label', `${str}${u === 'f' ? '°F' : '°C'}`);
    if (str === this._str && this.parts.length) return;
    this._str = str;
    const pitch = this.p('dot', 4.4);
    const { pts, w } = this.targets(str, pitch);
    const W = Math.max(w, this._w || 0), H = 14 * pitch;
    this._w = w;
    const dpr = Math.min(devicePixelRatio || 1, 2.5);
    this.cv.width = W * dpr; this.cv.height = H * dpr; this.cv.style.width = W + 'px'; this.cv.style.height = H + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.W = W; this.H = H; this.pitch = pitch;
    const old = this.parts;
    const first = !old.length;
    const next = pts.map((p, i) => {
      const o = old[i];
      const from = o ? { x: o.x, y: o.y, a: o.a } : { x: p.x + (Math.random() - 0.5) * pitch * 4, y: -Math.random() * H * 1.4 - pitch, a: 0 };
      return { ...from, fx: from.x, fy: from.y, fa: from.a, tx: p.x, ty: p.y, ta: 1, d: (p.x / W) * 0.35 + Math.random() * (first ? 0.45 : 0.15) };
    });
    for (let i = pts.length; i < old.length; i++) { // extra dots drain away
      const o = old[i];
      next.push({ ...o, fx: o.x, fy: o.y, fa: o.a, tx: o.x + (Math.random() - 0.5) * pitch * 3, ty: H + pitch * 6, ta: 0, d: Math.random() * 0.2 });
    }
    this.parts = next;
    this.t0 = null;
    if (reducedMotion()) { this.parts.forEach((p) => { p.x = p.tx; p.y = p.ty; p.a = p.ta; }); this.paint(); this.parts = this.parts.filter((p) => p.ta > 0); return; }
    Ticker.add(this._tick);
  }
  frame(t) {
    if (this.t0 == null) this.t0 = t;
    const el = t - this.t0, dur = 0.75;
    let done = true;
    for (const p of this.parts) {
      const k = Math.min(1, Math.max(0, (el - p.d) / dur));
      if (k < 1) done = false;
      p.x = p.fx + (p.tx - p.fx) * easeInOut(k);
      p.y = p.fy + (p.ty - p.fy) * easeOutBounce(k);
      p.a = p.fa + (p.ta - p.fa) * Math.min(1, k * 2);
    }
    this.paint();
    if (done) { Ticker.remove(this._tick); this.parts = this.parts.filter((p) => p.ta > 0); }
  }
  paint() {
    const { ctx, W, H, pitch } = this;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = this.p('color') || getComputedStyle(this).color;
    const r = pitch * 0.4;
    for (const p of this.parts) {
      if (p.a <= 0.02) continue;
      ctx.globalAlpha = p.a;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
define('wk-dot-temp', WkDotTemp);

/* ================================================================== */
/* 14 · <wk-moon-phase>  halftone moon with real terminator             */
/* ================================================================== */
const PHASE_NAMES = [[0.0339, 'New moon'], [0.216, 'Waxing crescent'], [0.284, 'First quarter'], [0.466, 'Waxing gibbous'], [0.534, 'Full moon'], [0.716, 'Waning gibbous'], [0.784, 'Last quarter'], [0.9661, 'Waning crescent'], [1.01, 'New moon']];
export class WkMoonPhase extends WKElement {
  static props = { phase: 'number', date: 'string', size: 'number', label: 'bool', card: 'bool' };
  static unitAware = false;
  static styles = `:host{display:inline-block}.wrap{display:flex;align-items:center;gap:18px}.card.wrap{padding:20px 22px}canvas{display:block}.name{font-size:16px;font-weight:600}.sub{font-size:13px;color:var(--wk-muted);margin-top:4px}`;
  template() {
    const ph = this.phase();
    const name = PHASE_NAMES.find(([lim]) => ph < lim)[1];
    const illum = Math.round(((1 - Math.cos(ph * Math.PI * 2)) / 2) * 100);
    const age = (ph * 29.53).toFixed(1);
    return `<div class="wrap ${this.p('card', false) ? 'card' : ''}" part="base"><canvas role="img" aria-label="${name}, ${illum}% illuminated"></canvas>
      ${this.p('label', true) ? `<div><div class="name">${name}</div><div class="sub">${illum}% illuminated · day ${age}</div></div>` : ''}</div>`;
  }
  phase() { const p = this.p('phase'); if (p != null) return ((p % 1) + 1) % 1; const d = this.p('date'); return moonPhase(d ? new Date(d) : new Date()); }
  afterRender() {
    const size = this.p('size', 96);
    const r = new HalftoneRenderer(this.$('canvas'), this);
    r.resize(size, size);
    r.draw(moonPhaseField(this.phase()), 0, { pitch: Math.max(2.2, size / 34), scale: 1 });
  }
  mounted() { this._theme = () => this.update(); document.addEventListener('wk-theme', this._theme); }
  unmounted() { document.removeEventListener('wk-theme', this._theme); }
}
define('wk-moon-phase', WkMoonPhase);

/* ================================================================== */
/* 27 · <wk-ambient>  full-bleed halftone weather backdrop (slot)       */
/* ================================================================== */
export class WkAmbient extends WKElement {
  static props = { condition: 'string', pitch: 'number', fps: 'number', static: 'bool' };
  static persistent = true;
  static unitAware = false;
  static styles = `:host{display:block;position:relative;overflow:hidden;background:var(--wk-bg);isolation:isolate}
    canvas{position:absolute;inset:0;z-index:-1;pointer-events:none;opacity:var(--wk-ambient-opacity,.55)}
    .content{position:relative}`;
  template() { return `<canvas part="canvas" aria-hidden="true"></canvas><div class="content" part="content"><slot></slot></div>`; }
  mounted() {
    this.r = new HalftoneRenderer(this.$('canvas'), this);
    this.ro = new ResizeObserver(() => { this.r.resize(this.clientWidth, this.clientHeight); this.draw(this._t || 1); });
    this.ro.observe(this);
    this.loop = animate(this, (t) => this.draw(t), { fps: this.p('fps', 30) });
    this._theme = () => { this.r.readColors(); this.draw(this._t || 1); };
    document.addEventListener('wk-theme', this._theme);
    this.refresh();
  }
  unmounted() { this.ro?.disconnect(); this.loop?.destroy(); document.removeEventListener('wk-theme', this._theme); }
  refresh() {
    if (!this.r) return;
    this._cond = this.p('condition', 'cloudy');
    this._static = this.p('static', false) || reducedMotion();
    if (this._static) { this.loop.stop(); this.draw(1); } else this.loop.start();
  }
  draw(t) {
    this._t = t;
    const { w, h } = this.r; if (!w || !h) return;
    const aspect = w / h;
    const f = ambientField(this._cond, aspect);
    const pitch = this.p('pitch', 9);
    // renderer works in centred units; remap to [0,aspect]x[0,1]
    const half = Math.min(w, h) / 2;
    this.r.draw((u, v, tt) => f((u * half + w / 2) / h, (v * half + h / 2) / h, tt), t, { pitch, scale: 1, minSize: 0.2 });
  }
}
define('wk-ambient', WkAmbient);

/* ================================================================== */
/* 23 · <wk-condition-chip>                                             */
/* ================================================================== */
export class WkConditionChip extends WKElement {
  static props = { condition: 'string', label: 'string', temp: 'number' };
  static unitAware = false;
  static styles = `.chip{display:inline-flex;align-items:center;gap:8px;padding:4px 12px 4px 6px;border-radius:999px;background:var(--wk-surface-2);border:1px solid var(--wk-border);font-size:13.5px}
    .t{color:var(--wk-muted);font-variant-numeric:tabular-nums}`;
  template() {
    const c = this.p('condition', 'clear'); const temp = this.p('temp');
    return `<span class="chip" part="base"><wk-halftone-icon condition="${esc(c)}" size="26"></wk-halftone-icon>${esc(this.p('label', conditionLabel(c)))}${temp != null ? `<span class="t"><wk-t value="${temp}"></wk-t>°</span>` : ''}</span>`;
  }
}
define('wk-condition-chip', WkConditionChip);

/* ================================================================== */
/* 30 · <wk-skeleton>  dotted loading placeholder                       */
/* ================================================================== */
export class WkSkeleton extends WKElement {
  static props = { variant: 'string', lines: 'number', width: 'string' };
  static unitAware = false;
  static styles = `:host{display:block}
    .b{border-radius:10px;background-color:var(--wk-faint);background-image:radial-gradient(circle,var(--wk-border-strong) 1.1px,transparent 1.4px);background-size:7px 7px;animation:p 1.6s ease-in-out infinite}
    @keyframes p{0%,100%{opacity:.45}50%{opacity:1}}
    @media (prefers-reduced-motion:reduce){.b{animation:none}}
    .stack{display:grid;gap:12px}`;
  template() {
    const v = this.p('variant', 'card'), w = esc(this.p('width', v === 'card' ? '384px' : '100%'));
    const line = (wd, h = 14) => `<div class="b" style="width:${wd};height:${h}px"></div>`;
    let inner;
    if (v === 'line') inner = Array.from({ length: this.p('lines', 3) }, (_, i) => line(i % 3 === 2 ? '60%' : '100%')).join('');
    else if (v === 'row') inner = `<div style="display:flex;gap:14px;align-items:center"><div class="b" style="width:40px;height:40px;border-radius:50%"></div><div class="stack" style="flex:1">${line('55%')}${line('35%', 11)}</div>${line('48px', 22)}</div>`;
    else if (v === 'stat') inner = `${line('50%', 12)}${line('70%', 22)}`;
    else inner = `<div style="display:flex;justify-content:space-between">${line('30%')}${line('14%')}</div>${line('42%', 48)}${line('34%')}<div class="b" style="height:170px;width:170px;margin:12px auto;border-radius:50%"></div><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:16px">${line('80%', 34)}${line('80%', 34)}${line('80%', 34)}</div>`;
    return `<div class="${v === 'card' ? 'card' : ''} stack" style="width:${w}" role="status" aria-label="Loading weather" part="base">${inner}</div>`;
  }
}
define('wk-skeleton', WkSkeleton);

/* ================================================================== */
/* helper · <wk-t>  inline unit-aware value (light DOM, inherits font)  */
/* ================================================================== */
export class WkT extends HTMLBase {
  static get observedAttributes() { return ['value', 'kind', 'suffix']; }
  connectedCallback() { injectTheme(); this._u = () => this.render(); document.addEventListener('wk-units', this._u); this.render(); }
  disconnectedCallback() { document.removeEventListener('wk-units', this._u); }
  attributeChangedCallback() { if (this.isConnected) this.render(); }
  render() {
    const kind = this.getAttribute('kind') || 'temp';
    const v = parseFloat(this.getAttribute('value'));
    const val = fmt[kind] ? fmt[kind](isNaN(v) ? null : v) : v;
    const suffix = this.hasAttribute('suffix') ? (kind === 'temp' ? fmt.tempUnit() : ' ' + fmt[kind + 'Unit']()) : '';
    this.textContent = `${val}${suffix}`;
  }
}
if (typeof customElements !== 'undefined' && !customElements.get('wk-t')) customElements.define('wk-t', WkT);
