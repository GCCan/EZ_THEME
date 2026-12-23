<template>
  <svg class="orbits" viewBox="164 84 472 472" aria-hidden="true" focusable="false">
    <defs>
      <radialGradient id="orbit-haze">
        <stop offset=".68" stop-color="#599fff" stop-opacity=".55"/>
        <stop offset=".75" stop-color="#407fe5" stop-opacity=".22"/>
        <stop offset="1" stop-color="#466fcb" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="orbit-sun">
        <stop stop-color="white"/>
        <stop offset=".09" stop-color="#e3fbff" stop-opacity=".95"/>
        <stop offset=".28" stop-color="#81ceff" stop-opacity=".54"/>
        <stop offset="1" stop-color="#4688ff" stop-opacity="0"/>
      </radialGradient>
      <clipPath id="orbit-surface"><circle r="236"/></clipPath>
      <clipPath id="orbit-front"><path d="M-380 0H380V110H-380Z"/></clipPath>
      <g id="orbit-track" fill="none">
        <ellipse rx="358" ry="96" stroke="currentColor" stroke-opacity=".32" stroke-width=".55"/>
        <ellipse class="signal" rx="358" ry="96" pathLength="1000" stroke="#adf2ff"
          stroke-width="2" stroke-linecap="round" stroke-dasharray="1 499" stroke-dashoffset="-92"/>
      </g>
    </defs>

    <g fill="currentColor">
      <circle v-for="s in stars" :key="s.x" :cx="s.x" :cy="s.y" :r="s.r" :opacity="s.a"/>
    </g>
    <g transform="translate(400 320)">
      <circle r="318" fill="url(#orbit-haze)"/>
      <circle cx="-111" cy="-208" r="111" fill="url(#orbit-sun)"/>
      <use href="#orbit-track" transform="rotate(-23)"/>
      <circle r="236" fill="#071127"/>
      <image :href="earthNight" x="-236" y="-236" width="472" height="472" clip-path="url(#orbit-surface)"/>
      <g transform="rotate(-23)" clip-path="url(#orbit-front)">
        <use href="#orbit-track"/>
      </g>
      <g transform="translate(-111 -208)">
        <circle r="46" fill="url(#orbit-sun)"/>
        <ellipse class="beam" rx="128" ry="2.4" fill="url(#orbit-sun)"/>
      </g>
    </g>
  </svg>
</template>

<script setup>
// Spherical projection and lighting baked from NASA Earth Observatory, Black Marble 2016.
// https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/
import earthNight from '@/assets/images/earth-night.jpg';

const stars = Array.from({ length: 168 }, (_, i) => ({
  x: 32 + (i * 197) % 733,
  y: 45 + (i * i * 59) % 547,
  r: 0.35 + (i % 9) / 9,
  a: 0.15 + (i % 7) / 12
}));
</script>

<style scoped>
.orbits { display: block; overflow: visible; color: var(--sky-stars); pointer-events: none; }
@media (min-width: 901px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) {
  .signal { animation: orbit-signal 24s linear infinite; }
  .beam { animation: orbit-light 5s ease-in-out infinite alternate; }
}
@keyframes orbit-signal { to { stroke-dashoffset: -1092; } }
@keyframes orbit-light { to { opacity: .55; transform: scaleX(.72); } }
</style>
