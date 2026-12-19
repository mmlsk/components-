/*!
 * Weather Kit — cards, lists, charts & controls
 */
import { WKElement, define, units, setUnits, fmt, esc, conditionLabel, tempColor, clamp } from '../core.js';
import './glyphs.js';

const tempHTML = (c) => `<wk-t value="${c}"></wk-t>°`;

/* ================================================================== */
/* 01 · <wk-weather-now>  hero card (recreates the reference layout)    */
/* ================================================================== */
export class WkWeatherNow extends WKElement {
  static props = {
    city: 'string', time: 'string', condition: 'string', label: 'string', temp: 'number', high: 'number', low: 'number',
    humidity: 'number', wind: 'number', uv: 'number', stats: 'json', 'glyph-size': 'number', dot: 'number',
  };
  static unitAware = false; // children format themselves → dot animation survives unit changes
  static styles = `
    :host{width:384px;max-width:100%}
    .card{display:flex;flex-direction:column;padding:28px 24px 24px}
    header{display:flex;justify-content:space-between;align-items:baseline}
    .city{font-size:16px;font-weight:600}
    .time{font-size:14px;color:var(--wk-muted)}
    .top{display:flex;justify-content:space-between;align-items:center;margin-top:18px;min-height:64px}
    .cond{margin-top:12px;font-size:16px;color:var(--wk-muted)}
    .glyph{display:flex;justify-content:center;margin:20px 0 22px}
    .stats{display:grid;grid-template-columns:repeat(var(--n,3),1fr)}
    .stats>*{padding-left:12px;border-left:1px solid var(--wk-border-strong)}
    .stats>*:first-child{padding-left:0;border-left:0}`;
  template() {
    const c = this.p('condition', 'partly-cloudy');
    const stats = this.p('stats') || [
      { kind: 'humidity', value: this.p('humidity', 62) },
      { kind: 'wind', value: this.p('wind', 12) },
      { kind: 'uv', value: this.p('uv', 6) },
    ];
    return `<article class="card" part="base" aria-label="Current weather in ${esc(this.p('city', ''))}">
      <header><span class="city">${esc(this.p('city', 'Lisbon'))}</span><span class="time">${esc(this.p('time', 'Now'))}</span></header>
      <div class="top"><wk-dot-temp value="${this.p('temp', 24)}" dot="${this.p('dot', 4.4)}" interactive></wk-dot-temp>
        <wk-hilo-pill high="${this.p('high', 27)}" low="${this.p('low', 16)}"></wk-hilo-pill></div>
      <div class="cond">${esc(this.p('label', conditionLabel(c)))}</div>
      <div class="glyph"><wk-halftone-icon condition="${esc(c)}" size="${this.p('glyph-size', 180)}"></wk-halftone-icon></div>
      <div class="stats" style="--n:${stats.length}">${stats.map((s) => `<wk-stat kind="${esc(s.kind || 'raw')}" value="${esc(s.value)}" ${s.label ? `label="${esc(s.label)}"` : ''} ${s.unit ? `unit="${esc(s.unit)}"` : ''}></wk-stat>`).join('')}</div>
    </article>`;
  }
}
define('wk-weather-now', WkWeatherNow);

/* ================================================================== */
/* 07 · <wk-hilo-pill>                                                  */
/* ================================================================== */
export class WkHiloPill extends WKElement {
  static props = { high: 'number', low: 'number' };
  template() { return `<span class="pill" part="base" aria-label="High ${fmt.temp(this.p('high'))} degrees, low ${fmt.temp(this.p('low'))} degrees">H ${fmt.temp(this.p('high'))}° <span class="muted">·</span> L ${fmt.temp(this.p('low'))}°</span>`; }
}
define('wk-hilo-pill', WkHiloPill);

/* ================================================================== */
/* 08 · <wk-stat>  label + unit-aware value                             */
/* ================================================================== */
const STAT = {
  humidity: ['Humidity', (v) => [v, '%', true]],
  percent: ['Chance', (v) => [v, '%', true]],
  pop: ['Precip. chance', (v) => [v, '%', true]],
  wind: ['Wind', (v) => [fmt.speed(v), fmt.speedUnit()]],
  gust: ['Gusts', (v) => [fmt.speed(v), fmt.speedUnit()]],
  uv: ['UV index', (v) => [v, '']],
  pressure: ['Pressure', (v) => [fmt.pressure(v), fmt.pressureUnit()]],
  visibility: ['Visibility', (v) => [fmt.distance(v), fmt.distanceUnit()]],
  precip: ['Precipitation', (v) => [fmt.precip(v), fmt.precipUnit()]],
  temp: ['Temperature', (v) => [fmt.temp(v), '°', true]],
  feels: ['Feels like', (v) => [fmt.temp(v), '°', true]],
  dew: ['Dew point', (v) => [fmt.temp(v), '°', true]],
  aqi: ['Air quality', (v) => [v, 'AQI']],
  raw: ['', (v) => [v, '']],
};
export class WkStat extends WKElement {
  static props = { kind: 'string', label: 'string', value: 'string', unit: 'string' };
  static styles = `:host{display:block}.value{margin-top:8px}`;
  template() {
    const kind = this.p('kind', 'raw'); const [lbl, f] = STAT[kind] || STAT.raw;
    const raw = this.p('value', ''); const num = parseFloat(raw);
    let [val, unit, tight] = f(isNaN(num) ? raw : num);
    if (this.p('unit')) unit = this.p('unit');
    return `<div part="base"><div class="label">${esc(this.p('label', lbl))}</div><div class="value">${esc(val)}${unit ? tight ? esc(unit) : `<span class="unit">${esc(unit)}</span>` : ''}</div></div>`;
  }
}
define('wk-stat', WkStat);

/* ================================================================== */
/* 04 · <wk-hourly-strip>                                               */
/* ================================================================== */
export class WkHourlyStrip extends WKElement {
  static props = { hours: 'json', title: 'string' };
  static unitAware = false;
  static styles = `:host{display:block;max-width:100%}
    .card{padding:20px 0 16px}
    .head{padding:0 22px 12px;border-bottom:1px solid var(--wk-border);margin-bottom:14px}
    .track{display:flex;gap:4px;overflow-x:auto;padding:0 16px;scroll-snap-type:x mandatory;scrollbar-width:none}
    .track::-webkit-scrollbar{display:none}
    .h{flex:0 0 auto;width:58px;display:flex;flex-direction:column;align-items:center;gap:8px;padding:8px 0;border-radius:16px;scroll-snap-align:start}
    .h.now{background:var(--wk-surface-2)}
    .tm{font-size:12.5px;color:var(--wk-muted)} .now .tm{color:var(--wk-fg);font-weight:600}
    .tp{font-size:16px;font-variant-numeric:tabular-nums}
    .pop{font-size:11px;color:var(--wk-rain-hi);height:12px;margin-top:-6px}`;
  template() {
    const hrs = this.p('hours', []);
    return `<section class="card" part="base"><div class="head label">${esc(this.p('title', 'Hourly forecast'))}</div><div class="track" role="list">${hrs.map((h, i) => `
      <div class="h ${i === 0 ? 'now' : ''}" role="listitem"><span class="tm">${i === 0 ? 'Now' : esc(h.time)}</span>
      <wk-halftone-icon condition="${esc(h.condition)}" size="36"></wk-halftone-icon>
      <span class="pop">${h.pop > 0 ? esc(h.pop) + '%' : ''}</span>
      <span class="tp">${tempHTML(h.temp)}</span></div>`).join('')}</div></section>`;
  }
}
define('wk-hourly-strip', WkHourlyStrip);

/* ================================================================== */
/* 06 · <wk-temp-range-bar>                                             */
/* ================================================================== */
function rangeBar(min, max, lo, hi, current) {
  const span = Math.max(1, max - min);
  const a = ((lo - min) / span) * 100, b = ((hi - min) / span) * 100;
  const cur = current != null ? clamp((current - min) / span, 0, 1) * 100 : null;
  return `<div class="bar"><div class="fill" style="left:${a}%;width:${Math.max(b - a, 3)}%;background:linear-gradient(90deg,${tempColor(lo)},${tempColor(hi)})"></div>${cur != null ? `<div class="cur" style="left:${cur}%"></div>` : ''}</div>`;
}
const BAR_CSS = `.bar{position:relative;height:6px;border-radius:9px;background:var(--wk-faint)}
  .fill{position:absolute;top:0;bottom:0;border-radius:9px}
  .cur{position:absolute;top:50%;width:10px;height:10px;margin:-5px 0 0 -5px;border-radius:50%;background:var(--wk-fg);box-shadow:0 0 0 3px var(--wk-surface)}`;
export class WkTempRangeBar extends WKElement {
  static props = { min: 'number', max: 'number', low: 'number', high: 'number', current: 'number' };
  static styles = `:host{display:block;min-width:160px}.r{display:grid;grid-template-columns:auto 1fr auto;gap:12px;align-items:center;font-variant-numeric:tabular-nums}.lo{color:var(--wk-muted)}${BAR_CSS}`;
  template() {
    const lo = this.p('low', 12), hi = this.p('high', 24);
    return `<div class="r" part="base" role="img" aria-label="Low ${fmt.temp(lo)}°, high ${fmt.temp(hi)}°"><span class="lo">${fmt.temp(lo)}°</span>${rangeBar(this.p('min', lo - 4), this.p('max', hi + 4), lo, hi, this.p('current'))}<span>${fmt.temp(hi)}°</span></div>`;
  }
}
define('wk-temp-range-bar', WkTempRangeBar);

/* ================================================================== */
/* 05 · <wk-daily-forecast>                                             */
/* ================================================================== */
export class WkDailyForecast extends WKElement {
  static props = { days: 'json', current: 'number', title: 'string' };
  static styles = `:host{display:block;max-width:100%}
    .card{padding:20px 22px 10px}
    .head{padding-bottom:12px;border-bottom:1px solid var(--wk-border)}
    .row{display:grid;grid-template-columns:52px 44px 34px 1fr 34px;gap:10px;align-items:center;padding:9px 0;border-bottom:1px solid var(--wk-border);font-variant-numeric:tabular-nums}
    .row:last-child{border-bottom:0}
    .d{font-size:15px} .lo{color:var(--wk-muted);text-align:right}
    .ic{display:flex;flex-direction:column;align-items:center}
    .pop{font-size:10.5px;color:var(--wk-rain-hi);line-height:1}${BAR_CSS}`;
  template() {
    const days = this.p('days', []);
    const min = Math.min(...days.map((d) => d.min)), max = Math.max(...days.map((d) => d.max));
    return `<section class="card" part="base"><div class="head label">${esc(this.p('title', `${days.length}-day forecast`))}</div>${days.map((d, i) => `
      <div class="row"><span class="d">${i === 0 ? 'Today' : esc(d.day)}</span>
      <span class="ic"><wk-halftone-icon condition="${esc(d.condition)}" size="30"></wk-halftone-icon>${d.pop > 0 ? `<span class="pop">${esc(d.pop)}%</span>` : ''}</span>
      <span class="lo">${fmt.temp(d.min)}°</span>${rangeBar(min, max, d.min, d.max, i === 0 ? this.p('current') : null)}<span>${fmt.temp(d.max)}°</span></div>`).join('')}</section>`;
  }
}
define('wk-daily-forecast', WkDailyForecast);

/* ================================================================== */
/* 15 · <wk-precip-chart>  next-hour precipitation (dot columns)        */
/* ================================================================== */
export class WkPrecipChart extends WKElement {
  static props = { values: 'json', step: 'number', type: 'string' };
  static styles = `:host{display:block;max-width:100%}.card{padding:20px 22px}
    .sum{font-size:15px;font-weight:600;margin:4px 0 14px}
    .ax{display:flex;justify-content:space-between;font-size:11.5px;color:var(--wk-muted);margin-top:8px}`;
  summary(vals, step) {
    const m = (i) => Math.round(i * step);
    const thr = 0.1, type = this.p('type', 'Rain');
    const intensity = (v) => (v < 2.5 ? 'Light' : v < 7.6 ? 'Moderate' : 'Heavy');
    const peak = Math.max(...vals);
    if (peak < thr) return 'No precipitation expected in the next hour';
    if (vals[0] >= thr) { const stop = vals.findIndex((v) => v < thr); return stop < 0 ? `${intensity(peak)} ${type.toLowerCase()} for the hour` : `${type} stopping in ${m(stop)} min`; }
    const start = vals.findIndex((v) => v >= thr); return `${intensity(peak)} ${type.toLowerCase()} starting in ${m(start)} min`;
  }
  template() {
    const vals = this.p('values', []); const n = vals.length || 1;
    const step = this.p('step', 60 / Math.max(1, n - 1));
    const rows = 9, W = 320, cw = W / n, H = rows * 10;
    const scale = Math.max(4, ...vals);
    let dots = '';
    vals.forEach((v, i) => {
      const lit = v < 0.1 ? 0 : Math.max(1, Math.round((Math.sqrt(v) / Math.sqrt(scale)) * rows));
      for (let r = 0; r < rows; r++) {
        const on = r < lit;
        dots += `<circle cx="${(i + 0.5) * cw}" cy="${H - (r + 0.5) * 10}" r="${on ? 3.1 : 1.3}" fill="${on ? 'var(--wk-rain-hi)' : 'var(--wk-faint)'}" ${on ? `opacity="${0.45 + 0.55 * (r / rows)}"` : ''}/>`;
      }
    });
    const total = Math.round((n - 1) * step);
    return `<section class="card" part="base"><div class="label">Next hour</div><div class="sum">${esc(this.summary(vals, step))}</div>
      <svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(this.summary(vals, step))}">${dots}</svg>
      <div class="ax"><span>Now</span><span>${Math.round(total / 4)}m</span><span>${Math.round(total / 2)}m</span><span>${Math.round((total * 3) / 4)}m</span><span>${total}m</span></div></section>`;
  }
}
define('wk-precip-chart', WkPrecipChart);

/* ================================================================== */
/* 16 · <wk-temp-curve>  smooth hourly temperature curve                */
/* ================================================================== */
let uid = 0;
export class WkTempCurve extends WKElement {
  static props = { points: 'json', title: 'string' };
  static styles = `:host{display:block;max-width:100%}.card{padding:20px 22px 16px}
    text{font-family:var(--wk-font);font-size:11px;fill:var(--wk-muted)} .t{fill:var(--wk-fg);font-size:12px;font-variant-numeric:tabular-nums}`;
  template() {
    const pts = this.p('points', []); if (pts.length < 2) return '';
    const W = 360, H = 150, padT = 28, padB = 22;
    const ts = pts.map((p) => p.temp), lo = Math.min(...ts), hi = Math.max(...ts), span = Math.max(1, hi - lo);
    const xy = pts.map((p, i) => [14 + (i / (pts.length - 1)) * (W - 28), padT + (1 - (p.temp - lo) / span) * (H - padT - padB)]);
    let d = `M${xy[0][0]},${xy[0][1]}`;
    for (let i = 0; i < xy.length - 1; i++) {
      const p0 = xy[i - 1] || xy[i], p1 = xy[i], p2 = xy[i + 1], p3 = xy[i + 2] || p2;
      d += ` C${p1[0] + (p2[0] - p0[0]) / 6},${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6},${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]},${p2[1]}`;
    }
    const id = `wkc${++uid}`;
    const every = pts.length > 12 ? 3 : pts.length > 8 ? 2 : 1;
    const labels = xy.map(([x, y], i) => (i % every ? '' : `<circle cx="${x}" cy="${y}" r="3" fill="var(--wk-surface)" stroke="${tempColor(pts[i].temp)}" stroke-width="2"/><text class="t" x="${x}" y="${y - 10}" text-anchor="middle">${fmt.temp(pts[i].temp)}°</text><text x="${x}" y="${H - 4}" text-anchor="middle">${esc(pts[i].time)}</text>`)).join('');
    return `<section class="card" part="base"><div class="label" style="margin-bottom:8px">${esc(this.p('title', 'Temperature'))}</div>
      <svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Temperature from ${fmt.temp(lo)} to ${fmt.temp(hi)} degrees">
      <defs><linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${tempColor(hi)}"/><stop offset="1" stop-color="${tempColor(lo)}"/></linearGradient>
      <linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${tempColor(hi)}" stop-opacity=".28"/><stop offset="1" stop-color="${tempColor(lo)}" stop-opacity="0"/></linearGradient></defs>
      <path d="${d} L${xy.at(-1)[0]},${H - padB} L${xy[0][0]},${H - padB} Z" fill="url(#${id}f)"/>
      <path d="${d}" fill="none" stroke="url(#${id}s)" stroke-width="2.5" stroke-linecap="round"/>${labels}</svg></section>`;
  }
}
define('wk-temp-curve', WkTempCurve);

/* ================================================================== */
/* 20 · <wk-weather-alert>                                              */
/* ================================================================== */
const ALERT = { advisory: ['var(--wk-info)', 'Advisory'], watch: ['var(--wk-warn)', 'Watch'], warning: ['var(--wk-bad)', 'Warning'], emergency: ['#d946ef', 'Emergency'] };
export class WkWeatherAlert extends WKElement {
  static props = { level: 'string', title: 'string', message: 'string', until: 'string', source: 'string', dismissible: 'bool' };
  static unitAware = false;
  static styles = `:host{display:block;max-width:100%}
    .a{display:grid;grid-template-columns:auto 1fr auto;gap:14px;padding:16px 18px;border-radius:18px;background:color-mix(in srgb,var(--c) 10%,var(--wk-surface));border:1px solid color-mix(in srgb,var(--c) 35%,transparent)}
    .ic{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;background:color-mix(in srgb,var(--c) 18%,transparent);color:var(--c)}
    .lv{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--c);font-weight:700}
    .tt{font-weight:600;margin-top:2px}.msg{font-size:13.5px;color:var(--wk-muted);margin-top:4px;line-height:1.45}
    .meta{font-size:12px;color:var(--wk-muted);margin-top:8px}
    button{all:unset;cursor:pointer;color:var(--wk-muted);width:26px;height:26px;display:grid;place-items:center;border-radius:8px}
    button:hover{background:var(--wk-faint);color:var(--wk-fg)} button:focus-visible{outline:2px solid var(--c)}`;
  template() {
    const [c, name] = ALERT[this.p('level', 'warning')] || ALERT.warning;
    const meta = [this.p('until') && `Until ${esc(this.p('until'))}`, this.p('source') && esc(this.p('source'))].filter(Boolean).join(' · ');
    return `<div class="a" role="alert" style="--c:${c}" part="base"><div class="ic"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 3 2 21h20L12 3z"/><path d="M12 10v5M12 18h.01"/></svg></div>
      <div><div class="lv">${name}</div><div class="tt">${esc(this.p('title', 'Severe weather'))}</div>${this.p('message') ? `<div class="msg">${esc(this.p('message'))}</div>` : ''}${meta ? `<div class="meta">${meta}</div>` : ''}</div>
      ${this.p('dismissible', false) ? '<button type="button" aria-label="Dismiss alert">✕</button>' : '<span></span>'}</div>`;
  }
  afterRender() { this.$('button')?.addEventListener('click', () => { this.emit('wk-dismiss', { level: this.p('level') }); this.hidden = true; }); }
}
define('wk-weather-alert', WkWeatherAlert);

/* ================================================================== */
/* 21 · <wk-location-header>  city + live local clock                   */
/* ================================================================== */
export class WkLocationHeader extends WKElement {
  static props = { city: 'string', region: 'string', timezone: 'string', meta: 'string' };
  static unitAware = false;
  static styles = `:host{display:block}.h{display:flex;justify-content:space-between;align-items:flex-end;gap:16px}
    .c{font-size:28px;font-weight:600;letter-spacing:-.01em;display:flex;align-items:center;gap:8px}
    .r{color:var(--wk-muted);font-size:14px;margin-top:2px}
    .clk{text-align:right;font-variant-numeric:tabular-nums}.tm{font-size:22px;letter-spacing:.02em}.dt{font-size:13px;color:var(--wk-muted)}
    .pin{color:var(--wk-muted)}`;
  template() {
    const tz = this.p('timezone') || undefined; const now = new Date();
    let time = '', date = '';
    try {
      time = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', timeZone: tz }).format(now);
      date = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'short', timeZone: tz }).format(now);
    } catch { time = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }
    return `<header class="h" part="base"><div><div class="c"><svg class="pin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s7-6.4 7-12a7 7 0 1 0-14 0c0 5.6 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>${esc(this.p('city', 'Lisbon'))}</div>
      <div class="r">${esc([this.p('region'), this.p('meta')].filter(Boolean).join(' · '))}</div></div>
      <div class="clk"><div class="tm"><time>${esc(time)}</time></div><div class="dt">${esc(date)}</div></div></header>`;
  }
  mounted() { this._iv = setInterval(() => this.update(), 20000); }
  unmounted() { clearInterval(this._iv); }
}
define('wk-location-header', WkLocationHeader);

/* ================================================================== */
/* 22 · <wk-unit-toggle>  global °C/°F or metric/imperial switch        */
/* ================================================================== */
export class WkUnitToggle extends WKElement {
  static props = { mode: 'string' };
  static styles = `.seg{display:inline-flex;padding:3px;border-radius:999px;background:var(--wk-surface-2);border:1px solid var(--wk-border)}
    button{all:unset;cursor:pointer;padding:6px 14px;border-radius:999px;font-size:13.5px;color:var(--wk-muted);transition:background .2s,color .2s}
    button[aria-pressed="true"]{background:var(--wk-fg);color:var(--wk-surface)}
    button:focus-visible{outline:2px solid var(--wk-info);outline-offset:2px}`;
  template() {
    const sys = this.p('mode', 'temp') === 'system';
    const opts = sys ? [['metric', 'Metric', units.temp === 'c'], ['imperial', 'Imperial', units.temp === 'f']] : [['c', '°C', units.temp === 'c'], ['f', '°F', units.temp === 'f']];
    return `<div class="seg" role="group" aria-label="Units" part="base">${opts.map(([v, l, on]) => `<button type="button" data-v="${v}" aria-pressed="${on}">${l}</button>`).join('')}</div>`;
  }
  afterRender() {
    this.shadowRoot.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      const v = b.dataset.v; setUnits(v === 'c' || v === 'f' ? { temp: v } : v);
    }));
  }
}
define('wk-unit-toggle', WkUnitToggle);

/* ================================================================== */
/* 24 · <wk-mini-widget>  compact square widget                         */
/* ================================================================== */
export class WkMiniWidget extends WKElement {
  static props = { city: 'string', condition: 'string', temp: 'number', high: 'number', low: 'number' };
  static styles = `:host{width:172px}.card{aspect-ratio:1;padding:18px;display:flex;flex-direction:column;justify-content:space-between;position:relative;overflow:hidden}
    .c{font-size:14px;font-weight:600}.t{font-size:46px;font-weight:300;letter-spacing:-.03em;line-height:1;margin-top:6px;font-variant-numeric:tabular-nums}
    .s{font-size:12.5px;color:var(--wk-muted);line-height:1.4}
    wk-halftone-icon{position:absolute;right:10px;top:10px}`;
  template() {
    const c = this.p('condition', 'clear');
    return `<div class="card" part="base"><div><div class="c">${esc(this.p('city', 'Lisbon'))}</div><div class="t">${fmt.temp(this.p('temp', 24))}°</div></div>
      <wk-halftone-icon condition="${esc(c)}" size="58"></wk-halftone-icon>
      <div class="s">${esc(conditionLabel(c))}<br>H ${fmt.temp(this.p('high', 27))}° · L ${fmt.temp(this.p('low', 16))}°</div></div>`;
  }
}
define('wk-mini-widget', WkMiniWidget);

/* ================================================================== */
/* 25 · <wk-city-list>  multi-location list (emits wk-select)           */
/* ================================================================== */
export class WkCityList extends WKElement {
  static props = { cities: 'json', selected: 'number' };
  static unitAware = false;
  static styles = `:host{display:block;max-width:100%}.card{padding:8px}
    button{all:unset;box-sizing:border-box;width:100%;display:grid;grid-template-columns:auto 1fr auto;gap:14px;align-items:center;padding:12px 14px;border-radius:16px;cursor:pointer;transition:background .2s}
    button:hover{background:var(--wk-faint)} button[aria-current="true"]{background:var(--wk-surface-2)}
    button:focus-visible{outline:2px solid var(--wk-info)}
    .n{font-weight:600}.m{font-size:12.5px;color:var(--wk-muted);margin-top:2px}
    .t{font-size:24px;font-weight:300;text-align:right;font-variant-numeric:tabular-nums}.hl{font-size:12px;color:var(--wk-muted)}`;
  template() {
    const sel = this.p('selected', 0);
    return `<div class="card" role="list" part="base">${this.p('cities', []).map((c, i) => `
      <button type="button" role="listitem" data-i="${i}" aria-current="${i === sel}"><wk-halftone-icon condition="${esc(c.condition)}" size="40"></wk-halftone-icon>
      <div><div class="n">${esc(c.city)}</div><div class="m">${esc([c.time, conditionLabel(c.condition)].filter(Boolean).join(' · '))}</div></div>
      <div><div class="t">${tempHTML(c.temp)}</div>${c.high != null ? `<div class="hl">H ${tempHTML(c.high)} L ${tempHTML(c.low)}</div>` : ''}</div></button>`).join('')}</div>`;
  }
  afterRender() {
    this.shadowRoot.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      const i = +b.dataset.i; this.selected = i; this.emit('wk-select', { index: i, city: this.p('cities', [])[i] });
    }));
  }
}
define('wk-city-list', WkCityList);

/* ================================================================== */
/* 26 · <wk-weather-ticker>  marquee of locations                       */
/* ================================================================== */
export class WkWeatherTicker extends WKElement {
  static props = { items: 'json', speed: 'number' };
  static unitAware = false;
  static styles = `:host{display:block;max-width:100%}
    .w{overflow:hidden;border-block:1px solid var(--wk-border);padding:10px 0;mask-image:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent)}
    .tr{display:flex;width:max-content;animation:m var(--d) linear infinite}
    .w:hover .tr{animation-play-state:paused}
    .i{display:inline-flex;align-items:center;gap:8px;padding:0 22px;font-size:14px;white-space:nowrap;border-right:1px solid var(--wk-border)}
    .t{color:var(--wk-muted);font-variant-numeric:tabular-nums}
    @keyframes m{to{transform:translateX(-50%)}}
    @media (prefers-reduced-motion:reduce){.tr{animation:none;flex-wrap:wrap;width:auto}}`;
  template() {
    const items = this.p('items', []);
    const one = items.map((c) => `<span class="i"><wk-halftone-icon condition="${esc(c.condition)}" size="24" static></wk-halftone-icon>${esc(c.city)} <span class="t">${tempHTML(c.temp)}</span></span>`).join('');
    return `<div class="w" part="base" aria-label="Weather ticker"><div class="tr" style="--d:${this.p('speed', 30)}s">${one}<span aria-hidden="true" style="display:contents">${one}</span></div></div>`;
  }
}
define('wk-weather-ticker', WkWeatherTicker);
