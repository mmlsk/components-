/*!
 * Weather Kit — gauges & health/biometeorology components
 */
import { WKElement, define, units, fmt, esc, clamp, compass, dewPoint, feelsLike, heatIndex, parseHM, cToF } from '../core.js';

const G = `:host{display:block;max-width:100%}.card{padding:20px 22px}
  .big{font-size:34px;font-weight:300;letter-spacing:-.02em;font-variant-numeric:tabular-nums;line-height:1.05}
  .big small{font-size:14px;color:var(--wk-muted);margin-left:4px;letter-spacing:0}
  .cat{font-weight:600;font-size:15px;margin-top:4px}
  .note{font-size:13px;color:var(--wk-muted);line-height:1.45;margin-top:8px}
  text{font-family:var(--wk-font)}`;
const polar = (cx, cy, r, deg) => { const a = ((deg - 90) * Math.PI) / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
const arcPath = (cx, cy, r, a0, a1) => { const [x0, y0] = polar(cx, cy, r, a0), [x1, y1] = polar(cx, cy, r, a1); return `M${x0},${y0} A${r},${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1},${y1}`; };

/* ================================================================== */
/* 09 · <wk-wind-compass>                                               */
/* ================================================================== */
const BEAUFORT = [[1, 'Calm'], [6, 'Light air'], [12, 'Light breeze'], [20, 'Gentle breeze'], [29, 'Moderate breeze'], [39, 'Fresh breeze'], [50, 'Strong breeze'], [62, 'Near gale'], [75, 'Gale'], [89, 'Strong gale'], [103, 'Storm'], [118, 'Violent storm'], [Infinity, 'Hurricane force']];
export const beaufort = (kmh) => { const i = BEAUFORT.findIndex(([lim]) => kmh < lim); return { force: i, name: BEAUFORT[i][1] }; };
export class WkWindCompass extends WKElement {
  static props = { speed: 'number', direction: 'number', gust: 'number', size: 'number' };
  static styles = `${G}.w{display:flex;gap:20px;align-items:center}
    .arrow{transition:transform .9s cubic-bezier(.2,.8,.2,1)}
    .cd{font-size:12px;fill:var(--wk-muted);font-weight:600}.cd.n{fill:var(--wk-fg)}
    .sp{font-size:26px;fill:var(--wk-fg);font-weight:300}.su{font-size:11px;fill:var(--wk-muted)}`;
  template() {
    const s = this.p('size', 168), c = 84, dir = this.p('direction', 315), sp = this.p('speed', 12), g = this.p('gust');
    let ticks = '';
    for (let i = 0; i < 72; i++) { const [x, y] = polar(c, c, 76, i * 5); ticks += `<circle cx="${x}" cy="${y}" r="${i % 6 === 0 ? 1.9 : 1}" fill="${i % 6 === 0 ? 'var(--wk-fg)' : 'var(--wk-border-strong)'}"/>`; }
    const card = [['N', 0], ['E', 90], ['S', 180], ['W', 270]].map(([l, a]) => { const [x, y] = polar(c, c, 61, a); return `<text class="cd ${l === 'N' ? 'n' : ''}" x="${x}" y="${y + 4}" text-anchor="middle">${l}</text>`; }).join('');
    const bf = beaufort(sp);
    return `<div class="card w" part="base"><svg width="${s}" height="${s}" viewBox="0 0 168 168" role="img" aria-label="Wind from ${compass(dir)} at ${fmt.speed(sp)} ${fmt.speedUnit()}">
      ${ticks}${card}
      <g class="arrow" style="transform:rotate(${dir + 180}deg);transform-origin:84px 84px">
        <path d="M84 14 L91 30 L84 26 L77 30 Z" fill="var(--wk-fg)"/>
        ${[40, 48, 116, 124, 132, 140].map((y) => `<circle cx="84" cy="${y}" r="${y > 100 ? 1.6 : 2}" fill="var(--wk-fg)" opacity="${y > 100 ? 0.45 : 1}"/>`).join('')}
      </g>
      <text class="sp" x="84" y="88" text-anchor="middle">${fmt.speed(sp)}</text><text class="su" x="84" y="104" text-anchor="middle">${fmt.speedUnit()}</text></svg>
      <div><div class="label">Wind</div><div class="cat">${compass(dir)} · ${Math.round(dir)}°</div>
      <div class="note">${bf.name} (Beaufort ${bf.force})${g != null ? `<br>Gusts ${fmt.speed(g)} ${fmt.speedUnit()}` : ''}</div></div></div>`;
  }
}
define('wk-wind-compass', WkWindCompass);

/* ================================================================== */
/* 10 · <wk-uv-meter>  WHO UV index + minutes to erythema               */
/* ================================================================== */
const UV = [[3, 'Low', '#22c55e', 'No protection needed for most people.'], [6, 'Moderate', '#eab308', 'Seek shade around midday; shirt, hat, SPF 30+ and sunglasses.'], [8, 'High', '#f97316', 'Protection required: shade 11:00–15:00, SPF 30+, reapply every 2 h.'], [11, 'Very high', '#ef4444', 'Extra protection: avoid midday sun, cover up, SPF 50+.'], [Infinity, 'Extreme', '#a855f7', 'Avoid being outside during midday hours; unprotected skin burns in minutes.']];
/** minimal erythemal dose by Fitzpatrick skin type (J/m², typical textbook values) */
const MED = { 1: 200, 2: 250, 3: 300, 4: 450, 5: 600, 6: 1000 };
export class WkUvMeter extends WKElement {
  static props = { value: 'number', 'skin-type': 'number' };
  static unitAware = false;
  static styles = `${G}.dots{display:flex;gap:6px;margin:14px 0 4px}.d{flex:1;height:10px;border-radius:5px;background:var(--wk-faint);transition:background .3s}
    .scale{display:flex;justify-content:space-between;font-size:11px;color:var(--wk-muted)}`;
  template() {
    const v = Math.max(0, this.p('value', 6)); const [, name, col, advice] = UV.find(([lim]) => v < lim);
    const st = clamp(Math.round(this.p('skin-type', 2)), 1, 6);
    const burn = v >= 1 ? Math.round(MED[st] / (1.5 * v)) : null; // 1 UVI = 0.025 W/m² erythemal = 1.5 J/m²/min
    const dots = Array.from({ length: 12 }, (_, i) => { const c = UV.find(([lim]) => i < lim)[2]; return `<span class="d" style="${i < Math.round(v) ? `background:${c}` : ''}"></span>`; }).join('');
    return `<div class="card" part="base" role="group" aria-label="UV index ${v}, ${name}"><div class="label">UV index</div>
      <div class="row between"><div class="big">${Math.round(v * 10) / 10}</div><div class="cat" style="color:${col}">${name}</div></div>
      <div class="dots">${dots}</div><div class="scale"><span>0</span><span>3</span><span>6</span><span>8</span><span>11+</span></div>
      <div class="note">${advice}${burn ? `<br>≈ ${burn} min to erythema, unprotected skin (Fitzpatrick ${['I', 'II', 'III', 'IV', 'V', 'VI'][st - 1]}).` : ''}</div></div>`;
  }
}
define('wk-uv-meter', WkUvMeter);

/* ================================================================== */
/* 11 · <wk-humidity-gauge>  dotted ring + dew point comfort            */
/* ================================================================== */
const DEW = [[10, 'Dry'], [16, 'Comfortable'], [18, 'Slightly humid'], [21, 'Humid'], [24, 'Very humid'], [Infinity, 'Oppressive']];
export class WkHumidityGauge extends WKElement {
  static props = { value: 'number', temp: 'number', dew: 'number' };
  static styles = `${G}.w{display:flex;gap:20px;align-items:center}.pc{font-size:24px;fill:var(--wk-fg);font-weight:300}`;
  template() {
    const h = clamp(this.p('value', 62), 0, 100);
    const t = this.p('temp'); const dp = this.p('dew') ?? (t != null ? dewPoint(t, h) : null);
    const n = 36; let dots = '';
    for (let i = 0; i < n; i++) { const a = -135 + (i / (n - 1)) * 270; const [x, y] = polar(60, 60, 50, a); const on = i / (n - 1) <= h / 100; dots += `<circle cx="${x}" cy="${y}" r="${on ? 3.4 : 1.6}" fill="${on ? 'var(--wk-rain-hi)' : 'var(--wk-border-strong)'}" opacity="${on ? 0.4 + 0.6 * (i / n) : 1}"/>`; }
    const comfort = dp != null ? DEW.find(([lim]) => dp < lim)[1] : null;
    return `<div class="card w" part="base"><svg width="120" height="110" viewBox="0 0 120 110" role="img" aria-label="Humidity ${h}%">${dots}<text class="pc" x="60" y="68" text-anchor="middle">${Math.round(h)}%</text></svg>
      <div><div class="label">Humidity</div>${dp != null ? `<div class="cat">${comfort}</div><div class="note">Dew point ${fmt.temp(dp)}°${fmt.tempUnit().slice(1)}</div>` : ''}</div></div>`;
  }
}
define('wk-humidity-gauge', WkHumidityGauge);

/* ================================================================== */
/* 12 · <wk-pressure-gauge>  barometer dial with trend                  */
/* ================================================================== */
export class WkPressureGauge extends WKElement {
  static props = { value: 'number', trend: 'string', min: 'number', max: 'number' };
  static styles = `${G}.w{display:flex;gap:18px;align-items:center}.needle{transition:transform 1s cubic-bezier(.2,.8,.2,1)}.v{font-size:20px;fill:var(--wk-fg);font-weight:300}.u{font-size:10.5px;fill:var(--wk-muted)}`;
  template() {
    const v = this.p('value', 1013), lo = this.p('min', 960), hi = this.p('max', 1050);
    const ang = -135 + clamp((v - lo) / (hi - lo)) * 270;
    let ticks = '';
    for (let i = 0; i <= 45; i++) { const a = -135 + (i / 45) * 270; const big = i % 5 === 0; const [x, y] = polar(60, 60, big ? 50 : 51, a); ticks += `<circle cx="${x}" cy="${y}" r="${big ? 1.8 : 0.9}" fill="${big ? 'var(--wk-fg)' : 'var(--wk-border-strong)'}"/>`; }
    const tr = this.p('trend', 'steady');
    const arrow = { rising: '↗', falling: '↘', steady: '→' }[tr] || '→';
    const hint = v < 1000 ? 'Low pressure — unsettled, cloud & rain likely' : v > 1020 ? 'High pressure — settled, mostly dry' : 'Near average pressure';
    return `<div class="card w" part="base"><svg width="120" height="112" viewBox="0 0 120 112" role="img" aria-label="Pressure ${fmt.pressure(v)} ${fmt.pressureUnit()}, ${tr}">
      ${ticks}<path d="${arcPath(60, 60, 42, -135, ang)}" stroke="var(--wk-info)" stroke-width="2" fill="none" stroke-linecap="round" opacity=".6"/>
      <g class="needle" style="transform:rotate(${ang}deg);transform-origin:60px 60px"><path d="M60 22 L62.5 60 L57.5 60 Z" fill="var(--wk-fg)"/></g><circle cx="60" cy="60" r="4" fill="var(--wk-fg)"/>
      <text class="v" x="60" y="92" text-anchor="middle">${fmt.pressure(v)}</text><text class="u" x="60" y="106" text-anchor="middle">${fmt.pressureUnit()}</text></svg>
      <div><div class="label">Pressure</div><div class="cat">${arrow} ${tr[0].toUpperCase() + tr.slice(1)}</div><div class="note">${hint}</div></div></div>`;
  }
}
define('wk-pressure-gauge', WkPressureGauge);

/* ================================================================== */
/* 13 · <wk-sun-arc>  sunrise → sunset path                             */
/* ================================================================== */
export class WkSunArc extends WKElement {
  static props = { sunrise: 'string', sunset: 'string', now: 'string' };
  static unitAware = false;
  static styles = `${G}.ft{display:flex;justify-content:space-between;font-size:13px;margin-top:6px;font-variant-numeric:tabular-nums}.ft .label{display:block;font-size:11.5px}`;
  template() {
    const rise = parseHM(this.p('sunrise', '06:42')), set = parseHM(this.p('sunset', '20:11'));
    const d = new Date(); const now = parseHM(this.p('now')) ?? d.getHours() * 60 + d.getMinutes();
    const f = (now - rise) / (set - rise), day = f >= 0 && f <= 1;
    const cf = clamp(f);
    const th = Math.PI * (1 - cf); const x = 150 + 130 * Math.cos(th), y = 100 - 82 * Math.sin(th);
    const len = set - rise; const dl = `${Math.floor(len / 60)}h ${len % 60}m`;
    const until = day ? set - now : (now < rise ? rise - now : rise + 1440 - now);
    const msg = day ? `Sunset in ${Math.floor(until / 60)}h ${until % 60}m` : `Sunrise in ${Math.floor(until / 60)}h ${until % 60}m`;
    return `<div class="card" part="base"><div class="row between"><span class="label">Sun</span><span class="label">${msg}</span></div>
      <svg viewBox="0 0 300 116" width="100%" role="img" aria-label="Sunrise ${this.p('sunrise', '06:42')}, sunset ${this.p('sunset', '20:11')}. ${msg}">
        <line x1="6" y1="100" x2="294" y2="100" stroke="var(--wk-border-strong)" stroke-dasharray="2 5"/>
        <path d="M20 100 A130 82 0 0 1 280 100" fill="none" stroke="var(--wk-border-strong)" stroke-width="1.5" stroke-dasharray="1 6" stroke-linecap="round"/>
        <path d="M20 100 A130 82 0 0 1 280 100" pathLength="1" fill="none" stroke="var(--wk-sun-hi)" stroke-width="2" stroke-dasharray="${cf} 1" stroke-linecap="round"/>
        ${day ? `<circle cx="${x}" cy="${y}" r="13" fill="var(--wk-sun-hi)" opacity=".18"/><circle cx="${x}" cy="${y}" r="7" fill="var(--wk-sun-hi)"/>` : `<circle cx="${now < rise ? 20 : 280}" cy="100" r="6" fill="none" stroke="var(--wk-muted)" stroke-width="1.5"/>`}
      </svg>
      <div class="ft"><span><span class="label">Sunrise</span>${esc(this.p('sunrise', '06:42'))}</span><span style="text-align:center"><span class="label">Daylight</span>${dl}</span><span style="text-align:right"><span class="label">Sunset</span>${esc(this.p('sunset', '20:11'))}</span></div></div>`;
  }
  mounted() { if (!this.p('now')) this._iv = setInterval(() => this.update(), 60000); }
  unmounted() { clearInterval(this._iv); }
}
define('wk-sun-arc', WkSunArc);

/* ================================================================== */
/* 17 · <wk-aqi>  US EPA Air Quality Index                              */
/* ================================================================== */
const AQI = [[50, 'Good', '#22c55e', 'Air quality is satisfactory; little or no risk.'], [100, 'Moderate', '#eab308', 'Unusually sensitive people should consider limiting prolonged exertion outdoors.'], [150, 'Unhealthy for sensitive groups', '#f97316', 'People with asthma/COPD, heart disease, children and older adults should reduce prolonged or heavy exertion.'], [200, 'Unhealthy', '#ef4444', 'Everyone may experience effects; sensitive groups should avoid prolonged exertion.'], [300, 'Very unhealthy', '#a855f7', 'Health alert: increased risk for everyone. Avoid outdoor exertion.'], [Infinity, 'Hazardous', '#be123c', 'Emergency conditions: everyone should avoid outdoor activity.']];
export class WkAqi extends WKElement {
  static props = { value: 'number', pollutant: 'string' };
  static unitAware = false;
  static styles = `${G}.w{display:flex;gap:18px;align-items:center}.v{font-size:26px;font-weight:300;fill:var(--wk-fg)}`;
  template() {
    const v = Math.max(0, this.p('value', 42)); const [, name, col, msg] = AQI.find(([lim]) => v <= lim);
    const bands = [0, 50, 100, 150, 200, 300, 400];
    const seg = bands.slice(0, -1).map((b, i) => `<path d="${arcPath(60, 62, 48, -120 + (i / 6) * 240 + 2, -120 + ((i + 1) / 6) * 240 - 2)}" stroke="${AQI[i][2]}" stroke-width="7" fill="none" stroke-linecap="round" opacity="${v > b ? 1 : 0.22}"/>`).join('');
    const idx = Math.min(5, bands.findIndex((b) => v <= b) - 1 < 0 ? 0 : bands.findIndex((b) => v <= b) - 1);
    const fr = idx + clamp((v - bands[idx]) / (bands[idx + 1] - bands[idx]));
    const [px, py] = polar(60, 62, 48, -120 + (fr / 6) * 240);
    return `<div class="card w" part="base"><svg width="120" height="104" viewBox="0 0 120 104" role="img" aria-label="Air quality index ${v}, ${name}">${seg}
      <circle cx="${px}" cy="${py}" r="6.5" fill="var(--wk-surface)" stroke="var(--wk-fg)" stroke-width="2.5"/>
      <text class="v" x="60" y="70" text-anchor="middle">${Math.round(v)}</text></svg>
      <div><div class="label">Air quality${this.p('pollutant') ? ` · ${esc(this.p('pollutant'))}` : ''}</div><div class="cat" style="color:${col}">${name}</div><div class="note">${msg}</div></div></div>`;
  }
}
define('wk-aqi', WkAqi);

/* ================================================================== */
/* 18 · <wk-feels-like>  wind chill / heat index explained              */
/* ================================================================== */
export class WkFeelsLike extends WKElement {
  static props = { temp: 'number', humidity: 'number', wind: 'number' };
  static styles = `${G}`;
  template() {
    const t = this.p('temp', 24), rh = this.p('humidity', 60), w = this.p('wind', 10);
    const { value, method } = feelsLike(t, rh, w);
    const diff = Math.round(value - t);
    let note = 'Similar to the actual temperature.';
    if (method === 'wind-chill' && diff <= -1) note = `Wind makes it feel ${-diff}° colder (wind chill).`;
    if (method === 'heat-index' && diff >= 1) note = `Humidity makes it feel ${diff}° warmer (heat index).`;
    if (method === 'wind-chill' && value <= -28) note += ' ⚠ Frostbite possible on exposed skin within 10–30 min.';
    return `<div class="card" part="base"><div class="label">Feels like</div><div class="big" style="margin-top:6px">${fmt.temp(value)}°</div>
      <div class="note">${note}<br>Actual ${fmt.temp(t)}° · RH ${Math.round(rh)}% · wind ${fmt.speed(w)} ${fmt.speedUnit()}</div></div>`;
  }
}
define('wk-feels-like', WkFeelsLike);

/* ================================================================== */
/* 19 · <wk-visibility>                                                 */
/* ================================================================== */
const VIS = [[1, 'Fog', 'Visibility under 1 km — drive with dipped headlights.'], [2, 'Poor', 'Mist or haze is limiting visibility.'], [5, 'Moderate', 'Some haze in the distance.'], [10, 'Good', 'Distant objects clearly visible.'], [Infinity, 'Excellent', 'Perfectly clear view.']];
export class WkVisibility extends WKElement {
  static props = { value: 'number' };
  static styles = `${G}.m{display:flex;gap:5px;margin:14px 0 2px;align-items:center}.m span{flex:1;height:4px;border-radius:3px;background:var(--wk-faint)}`;
  template() {
    const v = Math.max(0, this.p('value', 16)); const [, name, note] = VIS.find(([lim]) => v < lim);
    const lit = Math.round(clamp(Math.log10(v + 1) / Math.log10(31)) * 14);
    return `<div class="card" part="base"><div class="label">Visibility</div><div class="row between" style="margin-top:6px"><div class="big">${fmt.distance(v)}<small>${fmt.distanceUnit()}</small></div><div class="cat">${name}</div></div>
      <div class="m" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<span style="${i < lit ? `background:var(--wk-fg);opacity:${0.25 + (0.75 * i) / 14}` : ''}"></span>`).join('')}</div><div class="note">${note}</div></div>`;
  }
}
define('wk-visibility', WkVisibility);

/* ================================================================== */
/* 28 · <wk-pollen>  allergen levels                                    */
/* ================================================================== */
const POLLEN = ['None', 'Low', 'Moderate', 'High', 'Very high'];
const POLLEN_C = ['var(--wk-border-strong)', '#22c55e', '#eab308', '#f97316', '#ef4444'];
const POLLEN_TIP = ['No allergy precautions needed.', 'Only highly sensitive people are likely to have symptoms.', 'Take your usual antihistamine/nasal steroid; limit long outdoor exposure.', 'Keep windows closed, wear wraparound sunglasses, shower and change after being outdoors.', 'Stay indoors where possible; start preventive medication early; asthma action plan at hand.'];
export class WkPollen extends WKElement {
  static props = { levels: 'json' };
  static unitAware = false;
  static styles = `${G}.r{display:grid;grid-template-columns:70px 1fr 78px;gap:10px;align-items:center;padding:7px 0;font-size:14px}
    .ds{display:flex;gap:5px}.ds span{width:10px;height:10px;border-radius:50%;background:var(--wk-faint)}.lv{font-size:12.5px;color:var(--wk-muted);text-align:right}`;
  template() {
    const lv = this.p('levels', { tree: 3, grass: 1, weed: 0 });
    const keys = Object.keys(lv); const worst = Math.max(...Object.values(lv).map(Number));
    return `<div class="card" part="base"><div class="row between"><span class="label">Pollen</span><span class="cat" style="color:${POLLEN_C[worst]}">${POLLEN[worst]}</span></div>
      ${keys.map((k) => { const v = clamp(Math.round(lv[k]), 0, 4); return `<div class="r"><span style="text-transform:capitalize">${esc(k)}</span><span class="ds" role="img" aria-label="${esc(k)} ${POLLEN[v]}">${[1, 2, 3, 4].map((i) => `<span style="${i <= v ? `background:${POLLEN_C[v]}` : ''}"></span>`).join('')}</span><span class="lv">${POLLEN[v]}</span></div>`; }).join('')}
      <div class="note">${POLLEN_TIP[worst]}</div></div>`;
  }
}
define('wk-pollen', WkPollen);

/* ================================================================== */
/* 29 · <wk-heat-risk>  NWS heat index tiers + clinical guidance        */
/* ================================================================== */
const HEAT = [
  [80, 'No heat stress', '#22c55e', 'Normal precautions.'],
  [90, 'Caution', '#eab308', 'Fatigue possible with prolonged exposure and activity. Hydrate regularly.'],
  [103, 'Extreme caution', '#f97316', 'Heat cramps and heat exhaustion possible. Take breaks in shade, 250 ml water every 15–20 min during exertion.'],
  [125, 'Danger', '#ef4444', 'Heat exhaustion likely; heat stroke possible with prolonged exposure. Limit exertion, check on older adults, infants and people on diuretics, β-blockers, anticholinergics or antipsychotics.'],
  [Infinity, 'Extreme danger', '#be123c', 'Heat stroke highly likely. Stay in cooled spaces.'],
];
export class WkHeatRisk extends WKElement {
  static props = { temp: 'number', humidity: 'number' };
  static styles = `${G}.tiers{display:grid;grid-template-columns:repeat(5,1fr);gap:4px;margin:12px 0 4px}.tiers span{height:6px;border-radius:4px;opacity:.25}
    .rf{margin-top:10px;padding:10px 12px;border-radius:12px;background:color-mix(in srgb,var(--wk-bad) 10%,transparent);font-size:12.5px;line-height:1.45}`;
  template() {
    const t = this.p('temp', 33), rh = this.p('humidity', 55);
    const hi = t >= 26.7 ? heatIndex(t, rh) : t; const hiF = cToF(hi);
    const i = HEAT.findIndex(([lim]) => hiF < lim); const [, name, col, advice] = HEAT[i];
    return `<div class="card" part="base"><div class="row between"><span class="label">Heat index</span><span class="cat" style="color:${col}">${name}</span></div>
      <div class="big" style="margin-top:6px">${fmt.temp(hi)}°<small>at ${fmt.temp(t)}° · ${Math.round(rh)}% RH</small></div>
      <div class="tiers" aria-hidden="true">${HEAT.map((h, k) => `<span style="background:${h[2]};${k === i ? 'opacity:1' : ''}"></span>`).join('')}</div>
      <div class="note">${advice}</div>
      ${i >= 3 ? `<div class="rf"><b>Heat stroke red flags:</b> core temp ≥ 40 °C with confusion, ataxia or seizures; hot skin (sweating may persist in exertional cases). Call emergency services and start rapid cooling — cold-water immersion is first-line.</div>` : ''}</div>`;
  }
}
define('wk-heat-risk', WkHeatRisk);
