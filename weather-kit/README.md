# 🌦️ Weather Kit

**30 weather Web Components that work in any framework and need no dependencies.** The style is a clean-room take on the *“Weather now”* card from nesdesign.co: animated **3D halftone glyphs**, a **dot-matrix temperature** that pours from °C into °F when tapped, a pill for the day's high and low, and a dark card with a soft border.

Works in plain HTML, React, Vue, Svelte, Astro, Next, Angular and Solid, because everything is native Custom Elements with Shadow DOM.

| | |
|---|---|
| 📦 Size | 64 KB min · **22 KB gzip**, with no dependencies |
| 🧩 Components | 30, plus the `<wk-t>` helper for inline values |
| 🎨 Glyphs | 14 animated conditions rendered as shaded halftone dots on canvas |
| 🌗 Theming | CSS custom properties, with light and dark built in |
| 🌍 Units | Change units in one place (°C/°F, km/h·mph·m/s·kn, hPa·inHg·mmHg, km/mi, mm/in) and every component follows |
| ♿ A11y | Roles and labels, `prefers-reduced-motion`, keyboard focus |
| ⚡ Perf | One shared `requestAnimationFrame` loop; each glyph pauses while off-screen; dots are batched into one `Path2D` per colour bucket |
| 🖥️ SSR | Safe to import on the server in Next, Astro and Nuxt |

> **Live gallery:** open `index.html` (`npm run dev` → <http://localhost:8765>). The page has a condition switcher, unit toggles and a light/dark switch.

---

## 🚀 Install & use

```html
<!-- A) No build step -->
<script src="dist/weather-kit.min.js"></script>

<!-- B) ES modules -->
<script type="module">import './src/index.js';</script>

<wk-weather-now city="Lisbon" condition="partly-cloudy"
  temp="24" high="27" low="16" humidity="62" wind="12" uv="6"></wk-weather-now>
```

Input data is **always metric** (°C, km/h, hPa, km, mm/h). The components convert it for display.

```js
import { setUnits, refreshTheme } from 'weather-kit';
setUnits('imperial');            // or setUnits({ temp: 'f' })
document.documentElement.dataset.wkTheme = 'light'; refreshTheme();
```

Complex props (arrays/objects) take either a **JSON attribute** or a **JS property**:

```js
document.querySelector('wk-hourly-strip').hours = [{ time: '14:00', condition: 'rain', temp: 18, pop: 70 }];
```

Live data needs no API key, via the Open-Meteo adapter:

```js
import { fetchOpenMeteo, hydrate } from 'weather-kit/adapters/open-meteo';
const wx = await fetchOpenMeteo({ latitude: 52.23, longitude: 21.01, city: 'Warszawa' });
hydrate(document.body, wx);   // fills every element that has data-wk="now|hours|days|wind|uv|..."
```

Framework snippets are in `examples/`: `react.jsx`, `vue.vue`, `astro.astro`, `vanilla.html` and `live-open-meteo.html`.

---

## 🧱 The 30 components

### Core / hero
| # | Tag | Key props | What it is |
|---|---|---|---|
| 01 | `wk-weather-now` | `city time condition label temp high low humidity wind uv stats glyph-size` | Hero card that recreates the reference layout |
| 02 | `wk-halftone-icon` | `condition size pitch static` | Animated 3D halftone glyph (14 conditions) |
| 03 | `wk-dot-temp` | `value unit dot interactive` | 5×7 dot-matrix number; a click pours the dots into the other unit |
| 07 | `wk-hilo-pill` | `high low` | “H 27° · L 16°” |
| 08 | `wk-stat` | `kind label value unit` | Label + formatted value (`humidity wind gust uv pressure visibility precip temp feels dew aqi pop raw`) |

### Forecasts & charts
| # | Tag | Key props |
|---|---|---|
| 04 | `wk-hourly-strip` | `hours=[{time,condition,temp,pop}]` (scroll-snap) |
| 05 | `wk-daily-forecast` | `days=[{day,condition,min,max,pop}] current` (temperature-coloured range bars) |
| 06 | `wk-temp-range-bar` | `min max low high current` |
| 15 | `wk-precip-chart` | `values=[mm/h…] step type`: next-hour dot columns plus a summary sentence (AMS light/moderate/heavy) |
| 16 | `wk-temp-curve` | `points=[{time,temp}]`: smooth Catmull-Rom curve with temperature gradient |

### Instruments
| # | Tag | Key props | Notes |
|---|---|---|---|
| 09 | `wk-wind-compass` | `speed direction gust` | Dotted rose, animated arrow, **Beaufort** force |
| 11 | `wk-humidity-gauge` | `value temp dew` | Dot ring; **dew point** (Magnus) and comfort class |
| 12 | `wk-pressure-gauge` | `value trend min max` | Barometer dial with trend arrow and synoptic hint |
| 13 | `wk-sun-arc` | `sunrise sunset now` | Daylight arc, day length, countdown |
| 14 | `wk-moon-phase` | `phase \| date size label card` | Halftone moon with a real terminator and illumination % |
| 19 | `wk-visibility` | `value (km)` | WMO-style classes (fog < 1 km) |

### 🩺 Health & biometeorology
| # | Tag | Key props | Clinical logic |
|---|---|---|---|
| 10 | `wk-uv-meter` | `value skin-type (1–6)` | WHO UVI categories and advice, plus **≈ minutes to erythema** = MED(Fitzpatrick) / (1.5 J·m⁻²·min⁻¹ × UVI) |
| 17 | `wk-aqi` | `value pollutant` | US EPA AQI bands and health messages (asthma/COPD, CVD, children, elderly) |
| 18 | `wk-feels-like` | `temp humidity wind` | NWS **wind chill** (T ≤ 10 °C) / **heat index** (Rothfusz); frostbite flag at WCT ≤ −28 °C |
| 28 | `wk-pollen` | `levels={tree,grass,weed,mold}` (0–4) | Graded allergy advice (antihistamine/INCS, windows, shower) |
| 29 | `wk-heat-risk` | `temp humidity` | NWS heat-index tiers; high-risk drugs (diuretics, β-blockers, anticholinergics, antipsychotics); **heat-stroke red flags → cold-water immersion** |

### Layout, lists & system
| # | Tag | Key props / events |
|---|---|---|
| 20 | `wk-weather-alert` | `level (advisory\|watch\|warning\|emergency) title message until source dismissible` → `wk-dismiss` |
| 21 | `wk-location-header` | `city region timezone meta`: live clock in the city's IANA time zone |
| 22 | `wk-unit-toggle` | `mode="temp\|system"`, stays in sync everywhere |
| 23 | `wk-condition-chip` | `condition label temp` |
| 24 | `wk-mini-widget` | `city condition temp high low`: square home-screen-style widget |
| 25 | `wk-city-list` | `cities=[…] selected` → `wk-select` |
| 26 | `wk-weather-ticker` | `items=[…] speed`: marquee that pauses on hover |
| 27 | `wk-ambient` | `condition pitch fps static`: full-bleed halftone backdrop with a `<slot>` for content |
| 30 | `wk-skeleton` | `variant="card\|row\|stat\|line" lines width`: dotted loading state |

**Conditions:** `clear` `clear-night` `partly-cloudy` `partly-cloudy-night` `cloudy` `fog` `drizzle` `rain` `storm` `snow` `blizzard` `hail` `wind` `hurricane`. `wmoToCondition()` maps WMO weather codes to these.

---

## 🎨 Theming

All tokens are CSS custom properties, so you can override them anywhere:

```css
:root {
  --wk-font: "Geist", system-ui;  --wk-radius: 20px;  --wk-surface: #101014;
  --wk-sun-lo: #7a2e05; --wk-sun-hi: #ffd23f;     /* each glyph material is a lo→hi ramp */
  --wk-cloud-lo/hi, --wk-moon-lo/hi, --wk-rain-lo/hi, --wk-snow-lo/hi, --wk-bolt-lo/hi
  --wk-ambient-opacity: .55;
}
```
Light theme: add `data-wk-theme="light"` (or the class `.wk-light`) to any ancestor, then call `refreshTheme()` so the canvases re-read their colours. Every component exposes `::part(base)` for outside styling.

## 🧠 How the halftone engine works

1. Each glyph is a **shading field** `f(u, v, t) → [intensity, material]` built from analytic primitives. Clouds are a union of spheres with a flat base and Lambert lighting from the upper left. The moon is extruded with a crescent cut-out. Rain streaks, flakes, bouncing hail, a lightning-flash polygon, sine fog bands and a log-spiral hurricane are all procedural.
2. The renderer samples that field on a square grid (`pitch` px). Dot radius ∝ √intensity, and colour comes from a 9-step material ramp.
3. Dots are batched into one `Path2D` per colour bucket, so a 180 px glyph (~1,300 dots) draws in about 1 ms.
4. `wk-dot-temp` turns digits into 2×2 sub-dot clusters. On a unit change, each dot tweens to its new slot (ease-in-out on x, bounce on y), extra dots drain away and missing ones pour in from above.

Write your own glyph:

```js
import { SCENES, cloud, sun } from 'weather-kit';
SCENES['my-sunny-spell'] = (u, v, t) => cloud(u, v, 0, .1, .9) ?? null;   // [intensity, ramp] | null
```

---

*Clean-room implementation: no code was copied from the original (paid) component. Only its publicly visible design and behaviour served as reference.*
