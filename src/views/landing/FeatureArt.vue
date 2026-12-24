<template>
  <svg v-if="kind === 'global'" viewBox="0 0 520 270" aria-hidden="true">
    <defs>
      <clipPath id="network-edge"><circle cx="260" cy="260" r="225" /></clipPath>
      <radialGradient id="network-node">
        <stop stop-color="white" />
        <stop offset=".15" stop-color="#a5fbff" />
        <stop offset="1" stop-color="#45bdff" stop-opacity="0" />
      </radialGradient>
    </defs>
    <image :href="earth" x="35" y="35" width="450" height="450" clip-path="url(#network-edge)" />
    <g fill="none" stroke="#8beaff" stroke-width="1.2">
      <path d="M68 196Q149 8 310 213Q390 80 454 205" />
      <path d="M123 245Q180 148 310 213Q240 26 140 142M310 213Q374 12 428 150" opacity=".55" />
    </g>
    <g v-for="[x,y] in nodes" :key="x" :transform="`translate(${x} ${y})`">
      <circle r="15" fill="url(#network-node)" />
      <circle r="3" fill="white" />
    </g>
  </svg>
  <svg v-else-if="kind === 'speed'" viewBox="0 0 220 180" aria-hidden="true">
    <defs>
      <linearGradient id="speed-light" x2="1" y2="0">
        <stop stop-color="#6996ff" stop-opacity="0"/>
        <stop offset=".6" stop-color="#a9ffff"/>
        <stop offset="1" stop-color="#568eff"/>
      </linearGradient>
    </defs>
    <g fill="none" stroke="url(#speed-light)">
      <path v-for="i in 24" :key="i" :d="`M0 ${101+i*3} C110 ${120+i*3} 110 ${70-i*3} 240 ${46+i*2}`"
        :stroke-width="i === 12 ? 3 : 1" :opacity="1 - Math.abs(i - 12) / 13"/>
    </g>
  </svg>
  <svg v-else viewBox="0 0 220 180" aria-hidden="true">
    <defs>
      <linearGradient id="shield-light" x2="1" y2="1">
        <stop stop-color="#efe8ff"/><stop offset=".45" stop-color="#9b98ff"/><stop offset="1" stop-color="#60efff"/>
      </linearGradient>
    </defs>
    <g transform="translate(111 89)" stroke="url(#shield-light)">
      <path v-for="i in 8" :key="i" d="M0 -55 Q24 -38 46 -35 V-4 Q46 34 0 57 Q-46 34 -46 -4 V-35 Q-24 -38 0 -55Z"
        :transform="`scale(${.76 + i * .107})`" :opacity="1 / i" fill="#9296ff" fill-opacity=".08"/>
      <path d="M-16 -1L-4 11 18 -13" fill="none" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    </g>
  </svg>
</template>

<script setup>
import earth from '@/assets/images/earth-night.jpg';

defineProps({ kind: { type: String, required: true } });
const nodes = [[68,196], [310,213], [454,205], [123,245], [140,142], [428,150]];
</script>
