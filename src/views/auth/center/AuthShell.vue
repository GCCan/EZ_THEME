<template>
  <div class="access-page">
    <div class="access-sky" aria-hidden="true">
      <svg class="access-stars" width="100%" height="100%">
        <circle v-for="star in stars" :key="star.id" :cx="star.x" :cy="star.y" :r="star.r" :opacity="star.alpha" />
      </svg>
      <div class="access-earth">
        <OrbitalScene />
        <svg class="access-routes" viewBox="0 0 472 472" fill="none">
          <defs>
            <radialGradient id="access-beacon">
              <stop stop-color="#edffff" />
              <stop offset=".18" stop-color="#83eaff" stop-opacity=".84" />
              <stop offset="1" stop-color="#419aff" stop-opacity="0" />
            </radialGradient>
          </defs>
          <g v-for="route in routes" :key="route.path">
            <path :d="route.path" stroke="#80d8ff" stroke-width=".45" stroke-opacity=".42" />
            <path class="route-light" :d="route.path" pathLength="100" :style="{ animationDelay: route.delay }" />
          </g>
          <g v-for="[x, y] in beacons" :key="x" :transform="`translate(${x} ${y})`">
            <circle r="6" fill="url(#access-beacon)" />
            <circle r=".95" fill="#e8ffff" />
          </g>
        </svg>
      </div>
    </div>
    <header class="access-bar">
      <router-link to="/">
        <img v-if="SITE_CONFIG.showLogo" src="/images/logo.png" alt="" width="32" height="32" />
        <span>{{ SITE_CONFIG.siteName }}</span>
      </router-link>
      <LanguageSelector globe />
    </header>
    <slot />
  </div>
</template>

<script setup>
import { onMounted, onUnmounted } from 'vue';
import { SITE_CONFIG } from '@/utils/baseConfig';
import LanguageSelector from '@/components/common/LanguageSelector.vue';
import OrbitalScene from '@/views/landing/OrbitalScene.vue';

// Coordinates share the globe's 472-unit viewport and scale with the horizon.
const beacons = [[38, 134], [88, 86], [155, 121], [335, 77], [390, 115], [435, 153]];
const routes = [
  { path: 'M38 134 Q53 75 88 86 Q120 76 155 121', delay: '-2s' },
  { path: 'M88 86 Q203 -78 335 77 Q375 55 390 115', delay: '-6s' },
  { path: 'M335 77 Q412 30 435 153', delay: '-4s' },
  { path: 'M435 153 Q410 103 390 115 Q290 26 155 121', delay: '-1s' }
];
const stars = Array.from({ length: 108 }, (_, id) => ({
  id, x: (id * 61.803 % 100) + '%', y: (id * id * 7.39 % 65) + '%',
  r: .45 + id % 4 * .21, alpha: .2 + id % 7 * .08
}));

const tint = document.createElement('meta');
tint.name = 'theme-color';
tint.content = '#080e21';
onMounted(() => document.head.prepend(tint));
onUnmounted(() => tint.remove());
</script>

<style lang="scss" src="./access.scss"></style>
