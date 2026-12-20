// Type hints for Weather Kit custom elements (React/TS JSX + DOM).
export type Condition = 'clear' | 'clear-night' | 'partly-cloudy' | 'partly-cloudy-night' | 'cloudy' | 'fog' | 'drizzle' | 'rain' | 'storm' | 'snow' | 'blizzard' | 'hail' | 'wind' | 'hurricane';
export interface Units { temp: 'c' | 'f'; speed: 'kmh' | 'mph' | 'ms' | 'kn'; pressure: 'hpa' | 'inhg' | 'mmhg'; distance: 'km' | 'mi'; precip: 'mm' | 'in' }
export declare const units: Units;
export declare function setUnits(next: Partial<Units> | 'metric' | 'imperial'): void;
export declare function refreshTheme(): void;
export declare const CONDITIONS: Record<Condition, string>;
export declare function dewPoint(tC: number, rh: number): number;
export declare function heatIndex(tC: number, rh: number): number;
export declare function windChill(tC: number, kmh: number): number;
export declare function feelsLike(tC: number, rh: number, kmh: number): { value: number; method: 'wind-chill' | 'heat-index' | 'air' };
export declare function moonPhase(date?: Date): number;
export declare function tempColor(c: number): string;

export interface Hour { time: string; condition: Condition; temp: number; pop?: number }
export interface Day { day: string; condition: Condition; min: number; max: number; pop?: number }
export interface City { city: string; condition: Condition; temp: number; high?: number; low?: number; time?: string }

type El<P> = Partial<P> & { class?: string; className?: string; style?: any; id?: string; slot?: string; children?: any; ref?: any; [k: `on${string}`]: any };
export interface WeatherKitElements {
  'wk-weather-now': El<{ city: string; time: string; condition: Condition; label: string; temp: number; high: number; low: number; humidity: number; wind: number; uv: number; stats: { kind: string; value: number | string; label?: string; unit?: string }[]; 'glyph-size': number; dot: number }>;
  'wk-halftone-icon': El<{ condition: Condition; size: number; pitch: number; static: boolean; label: string }>;
  'wk-dot-temp': El<{ value: number; unit: 'c' | 'f'; dot: number; interactive: boolean; color: string }>;
  'wk-hourly-strip': El<{ hours: Hour[] | string; title: string }>;
  'wk-daily-forecast': El<{ days: Day[] | string; current: number; title: string }>;
  'wk-temp-range-bar': El<{ min: number; max: number; low: number; high: number; current: number }>;
  'wk-hilo-pill': El<{ high: number; low: number }>;
  'wk-stat': El<{ kind: string; label: string; value: number | string; unit: string }>;
  'wk-wind-compass': El<{ speed: number; direction: number; gust: number }>;
  'wk-uv-meter': El<{ value: number; 'skin-type': 1 | 2 | 3 | 4 | 5 | 6 }>;
  'wk-humidity-gauge': El<{ value: number; temp: number; dew: number }>;
  'wk-pressure-gauge': El<{ value: number; trend: 'rising' | 'falling' | 'steady'; min: number; max: number }>;
  'wk-sun-arc': El<{ sunrise: string; sunset: string; now: string }>;
  'wk-moon-phase': El<{ phase: number; date: string; size: number; label: boolean; card: boolean }>;
  'wk-precip-chart': El<{ values: number[] | string; step: number; type: string }>;
  'wk-temp-curve': El<{ points: { time: string; temp: number }[] | string; title: string }>;
  'wk-aqi': El<{ value: number; pollutant: string }>;
  'wk-feels-like': El<{ temp: number; humidity: number; wind: number }>;
  'wk-visibility': El<{ value: number }>;
  'wk-weather-alert': El<{ level: 'advisory' | 'watch' | 'warning' | 'emergency'; title: string; message: string; until: string; source: string; dismissible: boolean }>;
  'wk-location-header': El<{ city: string; region: string; timezone: string; meta: string }>;
  'wk-unit-toggle': El<{ mode: 'temp' | 'system' }>;
  'wk-condition-chip': El<{ condition: Condition; label: string; temp: number }>;
  'wk-mini-widget': El<{ city: string; condition: Condition; temp: number; high: number; low: number }>;
  'wk-city-list': El<{ cities: City[] | string; selected: number }>;
  'wk-weather-ticker': El<{ items: City[] | string; speed: number }>;
  'wk-ambient': El<{ condition: Condition; pitch: number; fps: number; static: boolean }>;
  'wk-pollen': El<{ levels: Record<string, 0 | 1 | 2 | 3 | 4> | string }>;
  'wk-heat-risk': El<{ temp: number; humidity: number }>;
  'wk-skeleton': El<{ variant: 'card' | 'row' | 'stat' | 'line'; lines: number; width: string }>;
  'wk-t': El<{ value: number; kind: 'temp' | 'speed' | 'pressure' | 'distance' | 'precip'; suffix: boolean }>;
}
declare global {
  interface HTMLElementTagNameMap { [K: `wk-${string}`]: HTMLElement }
  namespace JSX { interface IntrinsicElements extends WeatherKitElements {} }
}
declare module 'react' { namespace JSX { interface IntrinsicElements extends WeatherKitElements {} } }
