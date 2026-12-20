<!-- vite.config: vue({ template: { compilerOptions: { isCustomElement: t => t.startsWith('wk-') } } }) -->
<script setup>
import 'weather-kit';
const hours = [{ time: '14:00', condition: 'rain', temp: 18, pop: 70 }, { time: '15:00', condition: 'cloudy', temp: 17 }];
</script>
<template>
  <wk-weather-now city="Gdańsk" condition="wind" :temp="9" :high="11" :low="5" :humidity="77" :wind="54" :uv="1" />
  <!-- .prop modifier sets the JS property directly (arrays/objects) -->
  <wk-hourly-strip :hours.prop="hours" />
  <wk-city-list :cities.prop="[]" @wk-select="(e) => console.log(e.detail)" />
</template>
