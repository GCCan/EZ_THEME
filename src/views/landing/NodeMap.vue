<template>
  <div class="atlas" @keydown.esc="picker ? picker = null : clearSelection()">
    <div class="network-heading">
      <h2>{{ labels.title }}</h2>
      <div v-if="points.length" class="stats">
        <span><b>{{ points.length }}</b>{{ labels.cities }}</span>
        <span v-if="total"><b>{{ account ? online + '/' + total : total }}</b>{{ account ? labels.online : (labels.routeLabel || labels.routes) }}</span>
        <span><b>{{ Object.keys(gateways).length }}</b>{{ labels.gateways }}</span>
      </div>
      <div class="gateways" role="group" :aria-label="labels.gateways">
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
        <span v-else>{{ caption }}</span>
      </p>
    </div>
    <div ref="viewport" class="viewport" dir="ltr">
      <div ref="world" class="world" :class="{ dragging: drag, interactive: ready }"
        @pointerdown="startDrag" @pointermove="dragTo" @pointerup="stopDrag"
        @pointercancel="stopDrag" @lostpointercapture="stopDrag">
        <div class="flight">
          <OrbitalScene opening :camera="camera" class="planet" @ready="ready = true" @fallback="ready = false" />
          <div v-if="ready" class="network-overlay">
            <svg viewBox="0 0 600 600" class="arcs" aria-hidden="true">
              <g :key="gateway" :class="{ running: running && inView, redraw: switched }">
                <g v-for="route in routes" :key="route.code" class="route"
                   :class="{ muted: highlighted && highlighted !== route.code, chosen: highlighted === route.code }"
                   :style="{ '--order': route.order, '--delay': route.delay, '--travel': route.travel }">
                  <path class="arc" :d="route.d" pathLength="100" />
                  <path v-if="running && inView && (!highlighted || highlighted === route.code)" class="beam" :d="route.d" pathLength="100" />
                </g>
              </g>
            </svg>
            <div v-if="origin.visible" class="origin" :style="position(origin)">
              <span>{{ labels[gateway] }}</span>
            </div>
            <button v-for="point in visiblePoints" :key="point.code" class="pin" type="button" tabindex="-1"
              :class="{ selected: highlighted === point.code, offline: point.online === 0 }"
              :style="{ ...position(point), '--diameter': 5 + Math.min(4, (point.total || point.count || 1) - 1) + 'px' }"
              :aria-label="name(point)" :aria-pressed="active?.code === point.code" @pointerenter="preview($event, point)" @pointerleave="hovered = ''"
              @click="pickPin(point, $event)">
              <span v-if="!picker && highlighted === point.code" class="tooltip"
                :class="{ 'align-left': point.x < 120, 'align-right': point.x > 480, below: nearOrigin(point) }">
                {{ name(point) }}
                <small v-if="locale.startsWith('zh') && point.en">{{ point.en }}</small>
              </span>
              <span v-else-if="!highlighted && captions[point.code]" :class="captions[point.code]">{{ name(point) }}</span>
            </button>
            <div v-if="picker" class="pin-picker" role="group" :aria-label="labels.cities"
              :class="{ below: picker.y < 230 }"
              :style="{ top: picker.y / 6 + '%', left: 'clamp(74px, ' + picker.x / 6 + '%, 100% - 74px)' }">
              <button v-for="city in picker.cities" :key="city.code" type="button"
                :aria-pressed="selected === city.code" @click="select(city)">
                {{ name(city) }}
              </button>
            </div>
          </div>
        </div>
      </div>
      <button v-if="ready" class="reset-view" type="button" :aria-label="labels.reset" :title="labels.reset" @click="clearSelection">
        <IconRotateClockwise :size="18" />
      </button>
    </div>
    <div class="regions">
      <button v-for="point in cityButtons" :key="point.code" type="button" :aria-pressed="active?.code === point.code"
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
import { IconRotateClockwise } from '@tabler/icons-vue';
import OrbitalScene from './OrbitalScene.vue';
import { vector, projection, flightPath, routeFocus, visiblePath } from './composables/globe';
import { cityDistance, coverage, gateways, entrances, coordinates, mapRegions, groupNodes } from './composables/nodeRegions';
import { createNodeMonitor } from './composables/nodeMonitor';

const props = defineProps({ labels: Object, locale: String, regions: Array, camera: { type: Object, required: true } });
const ready = ref(false);
const switched = ref(false);
const hovered = ref('');
const viewport = ref(null);
const world = ref(null);
defineExpose({ frame: () => world.value });
const account = Boolean(localStorage.getItem('token'));
const published = mapRegions(props.regions || []);
const points = ref(account ? [] : published.length ? published : mapRegions(coverage));
const gateway = ref('shanghai');
const start = computed(() => vector(entrances[gateway.value]));
const view = ref([props.camera.lon, props.camera.lat]);
const project = computed(() => projection(...view.value));
const origin = computed(() => project.value(start.value));
const nearOrigin = point => origin.value.visible &&
  Math.hypot(point.x - origin.value.x, point.y - origin.value.y) < 65;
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
const captions = { FRA: 'above', AUH: 'below', SIN: 'below', TYO: 'east', LAX: 'below' };
const selected = ref('');
const failed = ref(false);
const loaded = ref(false);
const names = computed(() => new Intl.DisplayNames([props.locale], { type: 'region' }));
const position = point => ({ left: point.x / 6 + '%', top: point.y / 6 + '%' });
const name = point => {
  if (!point.zh) return names.value.of(point.code);
  if (props.locale === 'zh-TW') return ({ MFM: '澳門', TYO: '東京', FRA: '法蘭克福', SFO: '舊金山', LAX: '洛杉磯', DFW: '達拉斯', CMI: '香檳', NYC: '紐約' })[point.code] || point.zh;
  return props.locale === 'zh-CN' ? point.zh : point.en;
};
const active = computed(() => points.value.find(p => p.code === selected.value));
const highlighted = computed(() => active.value?.code || hovered.value);
const distance = computed(() => active.value ? cityDistance(gateway.value, active.value.code) : null);
const total = computed(() => points.value.reduce((sum, point) => sum + (account ? point.total : point.count || 0), 0));
const online = computed(() => points.value.reduce((sum, point) => sum + (point.online || 0), 0));
const caption = computed(() => {
  if (failed.value) return props.labels.error;
  if (account && !loaded.value) return props.labels.online + ' …';
  if (!points.value.length) return props.labels.empty;
  return ready.value ? props.labels.drag : props.labels.diagram;
});
const journeys = computed(() => points.value.map((point, i) => {
  const end = vector(coordinates(point.code));
  const path = flightPath(start.value, end);
  return { point, end, path, order: Math.min(1, path.length / 110),
    delay: Math.min(i, 12) * 26 + 'ms', travel: 2 + path.length / 26 + 's' };
}));
const visiblePoints = computed(() => journeys.value.map(({ point, end }) =>
  ({ ...point, ...project.value(end) })).filter(p => p.visible));
const routes = computed(() => journeys.value.map(({ point, path, order, delay, travel }) => ({
  code: point.code, d: visiblePath(path, project.value), order, delay, travel
})).filter(route => route.d));

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let animation;
function orient(lon, lat) {
  view.value = [lon, lat];
  Object.assign(props.camera, { lon, lat });
  props.camera.invalidate?.();
}
// Compare projected distances in CSS pixels, including at mobile scale.
const picker = ref(null);
function pickPin(point, event) {
  const diameter = world.value.getBoundingClientRect().width;
  const radius = event.pointerType === 'touch' ? 15 : 12;
  const nearby = visiblePoints.value.filter(other =>
    Math.hypot(other.x - point.x, other.y - point.y) * diameter / 600 <= radius
  );
  const cities = cityButtons.value.filter(city => nearby.some(other => other.code === city.code));
  if (cities.length < 2) return select(point);
  cancelAnimationFrame(animation);
  props.camera.moving = false;
  hovered.value = '';
  picker.value = { x: point.x, y: point.y, cities };
}
function dismissPicker(event) {
  if (picker.value && !event.target.closest('.pin-picker')) picker.value = null;
}
function focusRoute() {
  picker.value = null;
  cancelAnimationFrame(animation);
  const [lon, lat] = view.value;
  const [toLon, toLat] = active.value
    ? routeFocus(start.value, vector(coordinates(active.value.code)))
    : gateway.value === 'shanghai' ? props.camera.home : [142, 27];
  const delta = toLon - lon - 360 * Math.round((toLon - lon) / 360);
  const begin = performance.now();
  const tick = now => {
    const p = reduced.matches ? 1 : Math.max(0, Math.min(1, (now - begin) / 920));
    const eased = p*p*(3-2*p);
    props.camera.moving = p < 1;
    orient(lon + delta * eased, lat + (toLat - lat) * eased);
    if (p < 1) animation = requestAnimationFrame(tick);
  };
  tick(begin);
}
function selectGateway(key) {
  switched.value = true;
  gateway.value = key;
  focusRoute();
}
function preview(event, point) {
  if (!picker.value && !drag.value && event.pointerType === 'mouse') hovered.value = point.code;
}
function clearSelection() {
  hovered.value = selected.value = '';
  focusRoute();
}
function select(point) {
  hovered.value = '';
  selected.value = selected.value === point.code ? '' : point.code;
  focusRoute();
  // The city list can extend below the fold on short screens.
  if (selected.value && ready.value && world.value.getBoundingClientRect().top < 0) {
    world.value.scrollIntoView({ block: 'center', behavior: reduced.matches ? 'instant' : 'smooth' });
  }
}
const drag = ref(null);
function startDrag(event) {
  if (!ready.value || !event.isPrimary || event.button !== 0 || event.target.closest('button')) return;
  cancelAnimationFrame(animation);
  const el = event.currentTarget;
  drag.value = { id: event.pointerId, x: event.clientX, y: event.clientY, size: el.clientWidth, view: view.value };
  props.camera.moving = true;
  hovered.value = '';
  el.setPointerCapture(event.pointerId);
}
function dragTo(event) {
  const d = drag.value;
  if (!d || d.id !== event.pointerId) return;
  const lon = d.view[0] - (event.clientX - d.x) * 165 / d.size;
  const lat = d.view[1] + (event.clientY - d.y) * 125 / d.size;
  orient(lon, Math.max(-80, Math.min(80, lat)));
}
function stopDrag(event) {
  if (drag.value?.id !== event.pointerId) return;
  props.camera.moving = false;
  drag.value = null;
}
watch(points, list => {
  picker.value = null;
  if (selected.value && !list.some(point => point.code === selected.value)) clearSelection();
});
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
  if (account) monitor = createNodeMonitor(fetchServerNodes, groupNodes, {
    onSuccess(data) { points.value = data; loaded.value = true; failed.value = false; },
    onFailure() { points.value = []; failed.value = true; }
  });
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(entries => {
      const entry = entries[entries.length - 1];
      visible = entry.isIntersecting;
      inView.value = entry.intersectionRatio >= .18;
      if (!inView.value) picker.value = null;
      sync();
    }, { threshold: [0, .18] });
    observer.observe(viewport.value);
  } else {
    visible = inView.value = true;
    sync();
  }
  document.addEventListener('pointerdown', dismissPicker);
  document.addEventListener('visibilitychange', sync);
});
onUnmounted(() => {
  cancelAnimationFrame(animation);
  observer?.disconnect();
  monitor?.stop();
  document.removeEventListener('pointerdown', dismissPicker);
  document.removeEventListener('visibilitychange', sync);
});
</script>

<style scoped lang="scss">
.atlas {
  width: 100%;
  max-width: 1240px;
  margin: auto;
  min-width: 0;
  display: grid;
  grid-template-columns: 40% 56%;
  column-gap: 4%;
  grid-template-rows: auto auto;
  align-content: center;
  align-items: center;
}
.network-heading, .regions, .reset-view {
  position: relative;
  z-index: 1;
  opacity: var(--network-copy, 0);
  pointer-events: var(--interaction, none);
}
// The globe is shared with the hero. Keep its controls out of focus until visible.
.network-heading, .network-overlay {
  visibility: var(--map-visibility, hidden);
}
.regions, .reset-view {
  visibility: var(--list-visibility, hidden);
}
.network-heading {
  align-self: end;
  h2 { font-size: clamp(32px, 3.6vw, 52px); font-weight: 600; line-height: 1.2; letter-spacing: -.035em; }
  p { color: var(--muted); font-size: 13px; min-height: 42px; line-height: 1.6; margin: 14px 0 0; text-wrap: balance; }
  .route-summary { color: #ffe2ae; font-variant-numeric: tabular-nums; }
}
.stats {
  display: flex;
  gap: clamp(20px, 3vw, 48px);
  margin: 36px 0 30px;
  color: var(--muted);
  font-size: 13px;
  span { min-width: 0; overflow-wrap: anywhere; }
  b { display: block; color: var(--ink); line-height: 1.1; letter-spacing: -.04em; font-size: clamp(26px, 2.6vw, 38px); font-weight: 500; margin-bottom: 7px; }
}
.gateways {
  display: inline-flex;
  padding: 3px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: #ffffff06;
  button {
    padding: 0 22px;
    min-height: 40px;
    color: var(--muted);
    font-size: 14px;
    border-radius: 9px;
    transition: background var(--motion-settle), color var(--motion-settle);
    &[aria-pressed=true] { color: #271d12; background: #f2d9ac; }
  }
}
.regions {
  align-self: start;
  display: flex;
  flex-wrap: wrap;
  padding-top: 14px;
  border-top: 1px solid var(--line);
  gap: 0 6px;
  button {
    min-height: 41px;
    padding: 0 9px;
    font-size: 14px;
    border-radius: 8px;
    color: #c9d1dc;
    transition: color var(--motion-quick), background-color var(--motion-quick);
    small { margin-inline-start: 4px; opacity: .65; font-variant-numeric: tabular-nums; }
    &[aria-pressed=true], &:hover { color: #ffe1ac; background: #ffce8112; }
  }
}
.viewport {
  grid-area: 1 / 2 / 3 / 3;
  width: 100%;
  position: relative;
}
.world {
  position: relative;
  width: min(89%, 68svh, 610px);
  aspect-ratio: 1;
  margin: auto;
  &.interactive {
    cursor: grab;
    pointer-events: var(--interaction, none);
    touch-action: pan-y pinch-zoom;
  }
  user-select: none;
  -webkit-user-select: none;
  &.dragging { cursor: grabbing; }
}
.flight, .network-overlay, .arcs {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.flight {
  transform-origin: top left;
  will-change: transform;
}
// Text and globe share one native timeline, including on reverse scroll.
.scroll-copy .network-heading,
.scroll-copy .regions,
.scroll-copy .reset-view {
  animation: show-heading auto linear both;
  animation-timeline: scroll(root block);
  animation-range: var(--flight-start) var(--flight-end);
}
.scroll-copy .regions, .scroll-copy .reset-view { animation-name: show-cities; }
@keyframes show-heading {
  0%, 47% { opacity: 0; animation-timing-function: cubic-bezier(.33333, 0, .66667, 1); }
  86%, 100% { opacity: 1; }
}
@keyframes show-cities {
  0%, 83% { opacity: 0; animation-timing-function: cubic-bezier(.22, 0, .78, 1); }
  100% { opacity: 1; }
}
// Keep the flight tied to native scrolling, even between WebGL frames.
.scroll-flight {
  --origin: 1;
  --routes: 1;
  --cities: 1;
  animation: approach auto linear both;
  animation-timeline: scroll(root block);
  animation-range: var(--flight-start) var(--flight-end);
}
// Reveal one composited layer instead of painting each SVG dash on every tick.
.scroll-flight .network-overlay,
.scroll-flight .planet::before {
  animation: reveal-network auto linear both;
  animation-timeline: scroll(root block);
  animation-range: var(--flight-start) var(--flight-end);
}
.scroll-flight :deep(.sun-layer) {
  animation: fade-sun auto linear both;
  animation-timeline: scroll(root block);
  animation-range: var(--flight-start) var(--flight-end);
}
@keyframes fade-sun {
  0%, 12% { opacity: 1; }
  62%, 100% { opacity: 0; }
}
@keyframes reveal-network {
  0%, 67% { opacity: 0; }
  92%, 100% { opacity: 1; }
}
@keyframes approach {
  0%, 2% {
    transform: var(--flight-from);
    animation-timing-function: cubic-bezier(.333333, 0, .666667, 1);
  }
  97%, 100% { transform: translate3d(0, 0, 0) scale(1); }
}
.planet {
  width: 100%;
  &::before {
    content: '';
    position: absolute;
    inset: -17%;
    border-radius: 50%;
    background: radial-gradient(closest-side, transparent 72%, #346bb628 75%, transparent 100%);
    opacity: var(--origin, 0);
  }
}
.planet :deep(svg) {
  mask-image: linear-gradient(transparent, black 10%, black 88%, transparent);
}
:global(.landing-page.is-scrolling .beam), :global(.landing-page.is-scrolling .origin::after) {
  animation-play-state: paused !important;
}
.arcs { overflow: visible; fill: none; }
.route {
  stroke: #bbddff;
  stroke-width: 1.45;
  transition: opacity var(--motion-settle), stroke var(--motion-quick);
  .arc { stroke-opacity: .82; }
  &.muted { opacity: .14; }
  &.chosen { stroke: #ffda97; stroke-width: 2.2; }
}
.beam {
  stroke: #fff3cf;
  stroke-width: 3;
  stroke-linecap: round;
  stroke-dasharray: 2 98;
  opacity: 0;
}
.origin, .atlas .pin {
  position: absolute;
  transform: translate(-50%, -50%);
  display: grid;
  place-items: center;
  border-radius: 50%;
  &::after { content: ''; border-radius: 50%; }
  span {
    position: absolute;
    white-space: nowrap;
    font-size: 12px;
    font-weight: 500;
    text-shadow: 0 1px 4px #000, 0 0 6px #000;
    pointer-events: none;
  }
}
.origin {
  z-index: 1;
  width: 11px;
  height: 11px;
  background: #fff5c7;
  box-shadow: 0 0 0 3px #ffcd7399, 0 0 14px 5px #ffb744;
  span { right: 21px; bottom: 9px; color: #ffdfa2; }
}
.atlas .pin {
  pointer-events: var(--interaction, none);
  width: 15px;
  height: 15px;
  &::after {
    width: var(--diameter);
    height: var(--diameter);
    background: #f5fbff;
    box-shadow: 0 0 0 3px #a4dbff33, 0 0 9px 3px #53b5fa94;
  }
  &.offline::after { background: #90939f; box-shadow: none; }
  &.selected { z-index: 2; }
  &.selected:not(.offline)::after { background: #ffe2b0; box-shadow: 0 0 0 4px #ffde9966, 0 0 14px #ffc066; }
  .above { bottom: 19px; }
  .below { top: 19px; }
  .east { left: 20px; }
  .tooltip {
    bottom: 23px;
    &.below { bottom: auto; top: 23px; }
    &.align-left { left: 0; }
    &.align-right { right: 0; }
    border-radius: 8px;
    border: 1px solid #ffffff35;
    padding: 6px 12px;
    background: #080e18ee;
    color: #ffe2ae;
    small { display: block; color: var(--muted); }
  }
}
.pin-picker {
  position: absolute;
  z-index: 3;
  pointer-events: var(--interaction, none);
  max-height: 144px;
  overflow: auto;
  width: 148px;
  margin-left: -74px;
  transform: translateY(calc(-100% - 30px));
  &.below { transform: translateY(18px); }
  padding: 4px;
  border: 1px solid #ffe2ae59;
  border-radius: 14px;
  box-shadow: 0 10px 32px #0009;
  background: #0b101bf7;
  button {
    width: 100%;
    min-height: 44px;
    font-size: 14px;
    border-radius: 10px;
    color: #eef5ff;
    &:is(:hover, :focus-visible, [aria-pressed=true]) { background: #ffdc991c; color: #ffe2ae; }
  }
}
@media (pointer: coarse) {
  .atlas .pin::before { content: ''; position: absolute; inset: -6px; }
}
.atlas .reset-view {
  position: absolute;
  right: 0;
  bottom: 0;
  display: grid;
  place-items: center;
  border-radius: 50%;
  width: 44px;
  height: 44px;
  border: 1px solid var(--line);
  background: #10141bd9;
  &:hover { border-color: #ffffff66; }
}
@media (prefers-reduced-motion: no-preference) {
  .origin { opacity: var(--origin, 0); }
  .atlas .pin { opacity: var(--cities, 0); }
  .regions, .reset-view {
    opacity: var(--list-opacity, 0);
    pointer-events: var(--list-events, none);
  }
  .arc {
    stroke-dasharray: 100;
    stroke-dashoffset: clamp(0, calc(100 - var(--routes, 0) * 135 + var(--order) * 35), 100);
  }
  .redraw .arc { animation: trace .82s var(--ease-out) var(--delay) backwards; }
  .running .beam { animation: travel var(--travel) ease-in-out calc(.5s + var(--delay) * 3) infinite; }
  .origin::after { position: absolute; inset: -4px; border: 1px solid #ffdb8e; animation: wave 3s ease-out infinite; }
  .tooltip, .route-summary { animation: reveal var(--motion-settle) var(--ease-out); }
}
@keyframes trace { from { stroke-dashoffset: 100; } }
@keyframes travel {
  0% { stroke-dashoffset: 0; }
  12%, 65% { opacity: var(--routes, 0); }
  82%, 100% { stroke-dashoffset: -98; opacity: 0; }
}
@keyframes wave { from { opacity: .9; } to { opacity: 0; transform: scale(3.8); } }
@keyframes reveal { from { opacity: 0; translate: 0 4px; } }
@media (max-width: 900px) {
  .atlas { grid-template-columns: 100%; grid-template-rows: auto auto auto; text-align: center; }
  .viewport { grid-area: 2 / 1; margin: 12px auto 24px; max-width: 560px; }
  .world { width: min(88%, 44svh); }
  .stats {
    justify-content: center;
    margin: 18px auto;
    gap: 24px;
    span { font-size: 12px; }
    b { font-size: 24px; margin-bottom: 4px; }
  }
  .regions { justify-content: center; gap: 0 3px; padding-top: 9px; }
  .regions button { padding: 0 8px; font-size: 13px; }
  .network-heading p { margin-top: 10px; }
  .atlas .pin span:not(.tooltip) { display: none; }
  .atlas .pin::after { max-width: 6px; max-height: 6px; }
  .origin { width: 8px; height: 8px; }
  .pin .tooltip { font-size: 12px; padding: 4px 8px; }
}
</style>
