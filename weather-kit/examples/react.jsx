// React 19+ passes objects/arrays straight to custom-element properties.
// React 18: pass JSON strings (hours={JSON.stringify(hours)}) or set them via a ref.
import 'weather-kit';                       // registers all <wk-*> elements (client side)
import { setUnits } from 'weather-kit';
import { useEffect, useRef } from 'react';

export function WeatherPanel({ data }) {
  const list = useRef(null);
  useEffect(() => {
    const el = list.current;
    const onSelect = (e) => console.log('selected', e.detail.city);
    el?.addEventListener('wk-select', onSelect);       // custom events → addEventListener
    return () => el?.removeEventListener('wk-select', onSelect);
  }, []);

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <wk-unit-toggle mode="system" />
      <wk-weather-now city={data.city} condition={data.condition} temp={data.temp}
        high={data.high} low={data.low} humidity={data.humidity} wind={data.wind} uv={data.uv} />
      <wk-hourly-strip hours={data.hours} />
      <wk-daily-forecast days={data.days} current={data.temp} />
      <wk-city-list ref={list} cities={data.cities} />
      <button onClick={() => setUnits('imperial')}>Imperial</button>
    </div>
  );
}
// Next.js: put this in a 'use client' component (or dynamic(() => import(...), { ssr: false })).
// The library is SSR-safe to import; elements upgrade on hydration.
