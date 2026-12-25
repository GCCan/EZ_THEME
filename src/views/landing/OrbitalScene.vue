<template>
  <div class="orbits" aria-hidden="true">
    <svg viewBox="164 84 472 472" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="orbit-haze">
          <stop offset=".68" stop-color="#599fff" stop-opacity=".55"/>
          <stop offset=".75" stop-color="#407fe5" stop-opacity=".22"/>
          <stop offset="1" stop-color="#466fcb" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="orbit-sun">
          <stop stop-color="white"/>
          <stop offset=".09" stop-color="#ffdfa6" stop-opacity=".95"/>
          <stop offset=".28" stop-color="#81ceff" stop-opacity=".54"/>
          <stop offset="1" stop-color="#4688ff" stop-opacity="0"/>
        </radialGradient>
        <clipPath id="orbit-surface"><circle r="236"/></clipPath>
      </defs>

      <g v-for="(layer, index) in stars" :key="index" fill="currentColor">
        <circle v-for="s in layer" :key="s.x" :cx="s.x" :cy="s.y" :r="s.r" :opacity="s.a"/>
      </g>
      <g v-if="!ready" class="fallback" :class="{ loading: opening && mounted }" transform="translate(400 320)">
        <circle r="318" opacity=".35" fill="url(#orbit-haze)"/>
        <circle cx="-96" cy="-216" r="48" fill="url(#orbit-sun)"/>
        <circle r="236" fill="#071127"/>
        <image :href="earthNight" x="-236" y="-236" width="472" height="472" clip-path="url(#orbit-surface)"/>
      </g>
    </svg>
    <canvas v-if="mounted" ref="canvas" @webglcontextlost="release"></canvas>
    <div v-if="mounted && layered" class="sun-layer">
      <canvas ref="sun"></canvas>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, nextTick } from 'vue';
import { drawEarth } from './earthRenderer';
import marble from '@/assets/images/black-marble-2016.jpg';

const props = defineProps({ opening: Boolean, camera: Object });
const ready = ref(false);
const sun = ref(null);
const layered = ref(false);
const emit = defineEmits(['fallback', 'ready']);
const canvas = ref(null);
const mounted = ref(false);
let stop;
function release() {
  stop?.();
  stop = undefined;
  if (mounted.value) emit('fallback');
  ready.value = false;
  mounted.value = false;
}
onMounted(async () => {
  layered.value = Boolean(props.camera && matchMedia('(max-width: 900px), (pointer: coarse)').matches);
  mounted.value = true;
  await nextTick();
  const image = new Image();
  image.src = marble;
  try {
    await image.decode();
    if (!canvas.value) return;
    stop = drawEarth(canvas.value, image, props.opening, () => { ready.value = true; emit('ready'); }, props.camera, sun.value);
    if (!stop) release();
  } catch {
    release();
  }
});
onUnmounted(() => stop?.());

// Spherical projection and lighting baked from NASA Earth Observatory, Black Marble 2016.
// https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/
import earthNight from '@/assets/images/earth-night.jpg';

const stars = [112, 54, 26].map((count, layer) => Array.from({ length: count }, (_, n) => {
  const i = n + layer * 127;
  return {
    x: (i * 197.33) % 800,
    y: (i * i * 59.1) % 610,
    r: .13 + layer * .15 + (i % 9) / 25,
    a: .19 + (i % 7) / 12
  };
}));
</script>

<style scoped>
.orbits { position: relative; aspect-ratio: 1; color: var(--sky-stars); pointer-events: none; }
svg, canvas { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
canvas { inset: -15%; width: 130%; height: 130%; }
.sun-layer {
  position: absolute;
  inset: 0;
  opacity: var(--sun-opacity, 0);
  pointer-events: none;
}
@media (prefers-reduced-motion: no-preference) {
  .sun-layer canvas { animation: sunrise 4.2s ease both; }
  @keyframes sunrise {
    from { opacity: 0; transform: translate(.45%, 1%); }
    68% { opacity: 1; }
    to { opacity: .88; transform: none; }
  }
  .fallback.loading { animation: reveal .8s .6s ease both; }
}
@media (prefers-reduced-motion: no-preference) and (min-width: 901px) and (pointer: fine) {
  svg circle:nth-child(4n) { animation: twinkle 4s ease-in-out infinite alternate; }
  svg circle:nth-child(7n) { animation: twinkle 7s -3s ease-in-out infinite alternate; }
}
@keyframes reveal { from { opacity: 0; } }
@keyframes twinkle { to { opacity: .1; } }
</style>
