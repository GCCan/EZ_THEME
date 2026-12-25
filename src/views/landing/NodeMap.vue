<template>
  <div class="atlas" @keydown.esc="clearSelection">
    <h2>{{ labels.title }}</h2>
    <div class="gateways" role="group" :aria-label="labels.gateways">
      <span>{{ labels.gateways }}</span>
      <button v-for="(_, key) in gateways" :key="key" type="button"
        :aria-pressed="gateway === key" @click="selectGateway(key)">{{ labels[key] }}</button>
    </div>
    <p role="status">
      <span v-if="active" :key="gateway + active.code" class="route-summary">
        {{ labels[gateway] }} → {{ name(active) }}
        <span v-if="distance != null"> · {{ labels.distance }} <bdi>{{ distance.toLocaleString(locale) }} km</bdi></span>
        <span v-if="active.total"> · {{ labels.online }} <bdi>{{ active.online }}/{{ active.total }}</bdi></span>
        <span v-else-if="active.count"> · {{ active.count }}{{ labels.routes }}</span>
      </span>
      <span v-else>{{ labels.diagram }} · {{ caption }}</span>
    </p>
    <div ref="viewport" class="viewport" dir="ltr">
      <div class="world" ref="world">
        <div class="land" aria-hidden="true"></div>
        <i v-for="(point, key) in gateways" :key="key" class="origin" :class="{ current: gateway === key }"
          :style="position(point)" :title="labels[key]"></i>
        <svg viewBox="0 0 1080 440" aria-hidden="true">
          <g :key="gateway" :class="{ running: running && inView, redraw: switched }">
            <g v-for="route in routes" :key="route.code" class="route"
               :class="{ muted: highlighted && highlighted !== route.code, chosen: highlighted === route.code }"
               :style="{ '--order': route.order, '--delay': route.delay, '--travel': route.travel }">
              <path class="arc" :d="route.d" pathLength="100" />
              <path v-if="running && inView && (!highlighted || highlighted === route.code)" class="beam" :d="route.d" pathLength="100" />
            </g>
          </g>
        </svg>
        <span class="port-label" :style="position(origin)" aria-hidden="true">{{ labels[gateway] }}</span>
        <button v-for="point in points" :key="point.code" class="pin" type="button"
          :class="{ selected: highlighted === point.code, offline: point.online === 0 }"
          :style="{ ...position(point), '--diameter': 5 + Math.min(4, (point.total || point.count || 1) - 1) + 'px' }"
          :aria-label="name(point)" :aria-pressed="active === point" @pointerenter="preview($event, point)" @pointerleave="hovered = ''"
          @click="select(point)">
          <span v-if="highlighted === point.code" class="tooltip">
            {{ name(point) }}
            <small v-if="locale.startsWith('zh') && point.en">{{ point.en }}</small>
          </span>
          <span v-else-if="!highlighted && captions[point.code]" :class="captions[point.code]">{{ name(point) }}</span>
        </button>
      </div>
    </div>
    <div class="regions" :class="{ complete: points.length === 14 }">
      <button v-for="point in cityButtons" :key="point.code" type="button" :aria-pressed="active === point"
        @pointerenter="preview($event, point)" @pointerleave="hovered = ''"
        @click="select(point)">
        {{ name(point) }}
        <small v-if="!account && point.count">{{ point.count }}</small>
        <small v-if="point.total" dir="ltr">{{ point.online }}/{{ point.total }}</small>
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { fetchServerNodes } from '@/api/servers';
import { cityDistance, coverage, gateways, mapRegions, groupNodes } from './composables/nodeRegions';
import { createNodeMonitor } from './composables/nodeMonitor';

const props = defineProps({ labels: Object, locale: String, regions: Array });
const switched = ref(false);
const hovered = ref('');
const viewport = ref(null);
const world = ref(null);
defineExpose({ mapBounds: () => world.value?.getBoundingClientRect() });
const account = Boolean(localStorage.getItem('token'));
const published = mapRegions(props.regions || []);
const points = ref(account ? [] : published.length ? published : mapRegions(coverage));
const gateway = ref('shanghai');
const origin = computed(() => gateways[gateway.value]);
// Keep the button order independent of route geometry and API response order.
const cityOrder = [
  'HKG', 'MFM', 'TPE', 'SIN', 'CCH', 'TYO', 'AUH',
  'SFO', 'LAX', 'DFW', 'CMI', 'ORD', 'NYC', 'FRA'
];
const rank = new Map(cityOrder.map((code, index) => [code, index]));
const cityButtons = computed(() => [...points.value].sort((a, b) =>
  (rank.get(a.code) ?? rank.size) - (rank.get(b.code) ?? rank.size)
));
// Leave densely clustered destinations to the selectable city list.
const captions = { FRA: 'above', AUH: 'below', SIN: 'below', TYO: 'east', LAX: 'below', NYC: 'east' };
const selected = ref('');
const failed = ref(false);
const loaded = ref(false);
const names = computed(() => new Intl.DisplayNames([props.locale], { type: 'region' }));
const position = point => ({ left: point.x / 10.8 + '%', top: point.y / 4.4 + '%' });
const name = point => {
  if (!point.zh) return names.value.of(point.code);
  if (props.locale === 'zh-TW') return ({ MFM: '澳門', TYO: '東京', FRA: '法蘭克福', SFO: '舊金山', LAX: '洛杉磯', DFW: '達拉斯', CMI: '香檳', NYC: '紐約' })[point.code] || point.zh;
  return props.locale === 'zh-CN' ? point.zh : point.en;
};
const active = computed(() => points.value.find(p => p.code === selected.value));
const highlighted = computed(() => active.value?.code || hovered.value);
const distance = computed(() => active.value ? cityDistance(gateway.value, active.value.code) : null);
const caption = computed(() => {
  if (!account) {
    if (published.length) return props.labels[gateway.value];
    const count = points.value.reduce((sum, point) => sum + point.count, 0);
    return points.value.length + props.labels.cities + ' · ' + count + props.labels.routes;
  }
  if (failed.value) return props.labels.error;
  if (!loaded.value) return props.labels.online + ' …';
  if (!points.value.length) return props.labels.empty;
  const sum = key => points.value.reduce((n, point) => n + point[key], 0);
  return props.labels.online + ' · ' + sum('online') + ' / ' + sum('total');
});
const routes = computed(() => {
  const { x: sx, y: sy } = origin.value;
  return points.value.map(({ x, y, code }, i) => {
    const distance = Math.hypot(x - sx, y - sy);
    const cx = (sx + x) / 2 + (y - sy) * .35;
    const cy = Math.min(y, sy) - Math.min(160, distance * .32) - (i % 3) * 10;
    return { code, d: `M${sx} ${sy} Q${cx} ${cy} ${x} ${y}`, order: Math.min(1, distance / 450), delay: Math.min(i, 12) * 26 + 'ms', travel: Math.min(7, 2.6 + distance / 100) + 's' };
  });
});

function center(smooth) {
  const el = viewport.value;
  if (!el) return;
  el.scrollTo({
    left: el.scrollWidth * (active.value || origin.value).x / 1080 - el.clientWidth / 2,
    behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant'
  });
}
function selectGateway(key) {
  switched.value = true;
  gateway.value = key;
  center(true);
}
function preview(event, point) {
  if (event.pointerType === 'mouse') hovered.value = point.code;
}
function clearSelection() {
  hovered.value = selected.value = '';
  center(true);
}
function select(point) {
  hovered.value = '';
  selected.value = active.value === point ? '' : point.code;
  center(true);
}
watch(() => points.value.length, () => center(false), { flush: 'post' });
let observer;
const inView = ref(false);
let monitor;
let visible = false;
const running = ref(false);
const sync = () => {
  running.value = visible && !document.hidden;
  monitor?.setVisible(running.value);
};
onMounted(() => {
  center(false);
  if (account) monitor = createNodeMonitor(fetchServerNodes, groupNodes, {
    onSuccess(data) { points.value = data; loaded.value = true; failed.value = false; },
    onFailure() { points.value = []; failed.value = true; }
  });
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(entries => {
      const entry = entries[entries.length - 1];
      visible = entry.isIntersecting;
      inView.value = entry.intersectionRatio >= .18;
      sync();
    }, { threshold: [0, .18] });
    observer.observe(viewport.value);
  } else {
    visible = inView.value = true;
    sync();
  }
  document.addEventListener('visibilitychange', sync);
});
onUnmounted(() => {
  observer?.disconnect();
  monitor?.stop();
  document.removeEventListener('visibilitychange', sync);
});
</script>

<style lang="scss" scoped>
.atlas {
  transform: translateY(var(--map-rise, 0px));
  width: 100%;
  min-width: 0;
  max-width: 1180px;
  margin: auto;
  text-align: center;
  > :is(h2, .gateways, p) {
    opacity: var(--map-title, 1);
    text-shadow: 0 2px 10px #050608;
  }
  &::before {
    content: '';
    position: absolute;
    inset: -35px 0 auto;
    height: 225px;
    z-index: -1;
    background: radial-gradient(ellipse closest-side, #050608ed, #05060899 63%, transparent);
    opacity: min(1, calc(3 * var(--map-title, 1)));
    pointer-events: none;
  }
  &:has(:focus-visible) > :is(h2, .gateways, p) { opacity: 1; }
  .route-summary { display: inline-block; color: #ffe2ac; font-variant-numeric: tabular-nums; }
  h2 { font-size: clamp(32px, 3.6vw, 54px); line-height: 1.2; letter-spacing: -.035em; font-weight: 600; }
  p { font-size: 14px; color: var(--muted); margin: 8px 0 10px; min-height: 22px; }
}
.atlas .gateways {
  display: flex;
  justify-content: center;
  align-items: center;
  flex-wrap: wrap;
  margin-top: 14px;
  gap: 6px;
  color: var(--muted);
  font-size: 14px;
  span { margin-inline-end: 6px; }
  button {
    min-height: 44px;
    padding-inline: 16px;
    border-radius: 9px;
    transition: color var(--motion-quick), border-color var(--motion-quick), background-color var(--motion-quick), scale var(--motion-quick);
    border: 1px solid var(--line);
    font-size: 14px;
    &[aria-pressed=true] {
      color: #ffe1a3;
      background: #ffbf4817;
      border-color: #ffd47a88;
    }
  }
}
.viewport {
  overflow-x: auto;
  scrollbar-width: none;
  background: radial-gradient(ellipse closest-side,#10213599, transparent);
  opacity: var(--map-opacity, 1);
  &:has(:focus-visible) { opacity: 1; }
  &::-webkit-scrollbar { display: none; }
}
.world {
  position: relative;
  min-width: 850px;
  overflow: hidden;
  aspect-ratio: 1080 / 440;
  mask-image: linear-gradient(90deg, transparent, black 5%, black 95%, transparent);
  background-image: linear-gradient(#aacfff0a 1px,transparent 1px), linear-gradient(90deg,#aacfff0a 1px,transparent 1px);
  background-size: 8.3333% 20.4545%;
  .land, svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  .land {
    // 540 projected pixels span 180 degrees. Crop 12px off the north.
    opacity: .88;

    transform: translateX(-36.111111%);
    &::before, &::after {
      content: '';
      position: absolute;
      inset: 0;
      mask-image: linear-gradient(transparent, black 12%, black 87%, transparent);
      background: url('@/assets/images/black-marble-2016.jpg') center 12% / 100% 122.7273% no-repeat,
                url('./world.svg') center / 100% 100% no-repeat;
      background-blend-mode: screen;
    }
    &::after { transform: translateX(100%); }
  }
  svg { fill: none; }
}
.route {
  stroke: #b6d9ff;
  stroke-width: 1;
  transition: opacity var(--motion-settle), stroke var(--motion-settle), stroke-width var(--motion-quick);
  .arc { stroke-opacity: .73; }
  &.muted { opacity: .12; }
  &.chosen { stroke: #ffe0a2; stroke-width: 1.6; }
}
.beam {
  stroke: #fff2d8;
  stroke-width: 2;
  stroke-dasharray: 2 98;
  stroke-linecap: round;
  opacity: 0;
}
@media (prefers-reduced-motion: no-preference) {
  .origin, .port-label { opacity: var(--origin, 1); }
  .atlas .pin, .regions { opacity: var(--cities, 1); }
  .atlas .pin.selected { opacity: 1; }
  .atlas:has(:focus-visible) :is(.pin, .origin, .port-label, .regions) { opacity: 1; }
  .arc {
    stroke-dasharray: 100;
    stroke-dashoffset: clamp(0, calc(100 - var(--routes, 1) * 135 + var(--order) * 35), 100);
  }
  .chosen .arc, .atlas:has(:focus-visible) .arc { stroke-dashoffset: 0; }
  .redraw .arc { animation: trace .72s var(--ease-out) var(--delay) backwards; }
  .tooltip, .route-summary { animation: map-reveal var(--motion-settle) var(--ease-out); }
  .gateways button:active, .regions button:active { scale: .96; }
  .pin::after { transition: scale var(--motion-quick), background-color var(--motion-quick); }
  .pin.selected::after { scale: 1.25; }
  .running { --beam-strength: var(--cities, 1); }
  .running .beam { animation: travel var(--travel) ease-in-out calc(.55s + var(--delay) * 3) infinite; }
  .origin.current::before, .origin.current::after {
    content: '';
    position: absolute;
    inset: -5px;
    border: 1px solid #ffda96;
    border-radius: inherit;
    animation: wave 3.2s ease-out infinite;
  }
  .origin.current::after { animation-delay: -1.6s; }
}
@keyframes trace { from { stroke-dashoffset: 100; } }
@keyframes map-reveal { from { opacity: 0; translate: 0 4px; } }
@keyframes travel {
  0% { stroke-dashoffset: 0; }
  12%, 65% { opacity: var(--beam-strength); }
  82%, 100% { stroke-dashoffset: -98; opacity: 0; }
}
@keyframes wave { from { opacity: .9; } to { opacity: 0; transform: scale(3.6); } }
.port-label, .pin span {
  position: absolute;
  font-size: 12px;
  font-weight: 500;
  color: #e1edfa;
  white-space: nowrap;
  text-shadow: 0 1px 3px #02060b, 0 0 7px #02060b;
  pointer-events: none;
}
.port-label { transform: translate(-100%, -100%); margin: -6px 0 0 -10px; color: #ffe0a2; }
.origin {
  position: absolute;
  transform: translate(-50%, -50%);
  z-index: 2;
  pointer-events: none;
  width: 11px;
  height: 11px;
  border-radius: 50%;
  border: 2px solid #ffd47a;
  background: #142039;
  &.current {
    background: #fff1c5;
    box-shadow: 0 0 0 3px #ffb95366, 0 0 12px 3px #ffae48;
  }
}
.atlas .pin {
  position: absolute;
  width: 14px;
  height: 14px;
  transform: translate(-50%, -50%);
  display: grid;
  place-items: center;
  border-radius: 50%;
  &::after {
    content: '';
    width: var(--diameter);
    height: var(--diameter);
    background: #ecffff;
    border-radius: 50%;
    box-shadow: 0 0 0 3px #bad8ff26, 0 0 10px 2px #71b6ff9c;
  }
  &.offline::after { background: #aaaec1; box-shadow: 0 0 0 5px #777d9744; }
  &.selected, &:hover, &:focus-visible { z-index: 3; outline: 1px solid var(--accent); }
  &.selected:not(.offline)::after { background: #ffe0a2; box-shadow: 0 0 12px #ffbf72; }
  .above { bottom: 18px; }
  .below { top: 18px; }
  .east { left: 20px; }
  .tooltip {
    small { display: block; color: var(--muted); font-size: 11px; }
    bottom: 24px;
    background: #101925ed;
    border: 1px solid #ffde9e66;
    border-radius: 6px;
    padding: 6px 12px;
    font-size: 14px;
    color: #ffdfaa;
  }
}
.regions {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 0 8px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--line);
  button {
    min-height: 44px;
    padding: 0 13px;
    border-radius: 8px;
    color: #c2c9d3;
    font-size: 14px;
    transition: color var(--motion-quick), background-color var(--motion-quick), scale var(--motion-quick);
    &[aria-pressed=true], &:hover { color: #ffe1ac; background: #ffce810d; }
    small { margin-inline-start: 4px; font-variant-numeric: tabular-nums; opacity: .7; }
  }
}
@media (min-width: 1000px) {
  .regions.complete {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    max-width: 960px;
    margin-inline: auto;
    button { padding-inline: 6px; }
  }
  .viewport { max-width: clamp(850px, 112svh, 1180px); margin-inline: auto; }
}
@media (max-width: 800px) {
  .atlas p { font-size: 13px; }
  .viewport { margin-inline: -7vw; mask-image: linear-gradient(90deg,transparent,black 7%,black 93%,transparent); }
  .regions button { padding: 0 10px; font-size: 13px; }
}
</style>
