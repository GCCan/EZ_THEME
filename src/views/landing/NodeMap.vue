<template>
  <div ref="root" class="atlas">
    <h2>{{ labels.title }}</h2>
    <div class="gateways" role="group" :aria-label="labels.gateways">
      <span>{{ labels.gateways }}</span>
      <button v-for="(_, key) in gateways" :key="key" type="button"
        :aria-pressed="gateway === key" @click="selectGateway(key)">{{ labels[key] }}</button>
    </div>
    <p role="status">{{ labels.diagram }} · {{ caption }}</p>
    <div ref="viewport" class="viewport" dir="ltr">
      <div class="world">
        <div class="land" aria-hidden="true"></div>
        <i v-for="(point, key) in gateways" :key="key" class="origin" :class="{ current: gateway === key }"
          :style="position(point)" :title="labels[key]"></i>
        <svg viewBox="0 0 1080 440" aria-hidden="true">
          <g v-for="route in routes" :key="route.code" :opacity="active && active.code !== route.code ? .22 : 1">
            <path :d="route.d" :stroke="active?.code === route.code ? '#ffe1a3' : '#7ddfff'" stroke-opacity=".78" />
            <path v-if="running && (!active || active.code === route.code)" class="beam" :d="route.d" pathLength="100" :style="{ animationDelay: route.delay }" />
          </g>
        </svg>
        <button v-for="point in points" :key="point.code" class="pin" type="button"
          :class="{ selected: active === point, offline: point.online === 0 }"
          :style="position(point)"
          :aria-label="name(point)" :aria-pressed="active === point" @click="select(point)">
          <span v-if="active === point">{{ name(point) }}</span>
        </button>
      </div>
    </div>
    <div class="regions" :class="{ complete: points.length === 14 }">
      <button v-for="point in cityButtons" :key="point.code" type="button" :aria-pressed="active === point"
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
import { coverage, gateways, mapRegions, groupNodes } from './composables/nodeRegions';
import { createNodeMonitor } from './composables/nodeMonitor';

const props = defineProps({ labels: Object, locale: String, regions: Array });
const root = ref(null);
const viewport = ref(null);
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
const caption = computed(() => {
  if (!account) {
    if (active.value) return props.labels[gateway.value] + ' → ' + name(active.value);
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
    const cy = Math.min(y, sy) - Math.min(145, distance * .36) - (i % 3) * 12;
    return { code, d: `M${sx} ${sy} Q${cx} ${cy} ${x} ${y}`, delay: -i * .71 + 's' };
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
  gateway.value = key;
  center(true);
}
function select(point) {
  selected.value = active.value === point ? '' : point.code;
  center(true);
}
watch(() => points.value.length, () => center(false), { flush: 'post' });
let observer;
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
      visible = entries[entries.length - 1].isIntersecting;
      sync();
    });
    observer.observe(root.value);
  } else {
    visible = true;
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
  width: 100%;
  min-width: 0;
  max-width: 1180px;
  margin: auto;
  text-align: center;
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
    border-radius: 24px;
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
  background: radial-gradient(ellipse closest-side,#135aa541,transparent);
  &::-webkit-scrollbar { display: none; }
}
.world {
  position: relative;
  min-width: 850px;
  overflow: hidden;
  aspect-ratio: 1080 / 440;
  mask-image: linear-gradient(90deg, transparent, black 5%, black 95%, transparent);
  .land, svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  .land {
    opacity: .78;
    background: url('./world.svg') center / 100% 100% no-repeat;
    transform: translateX(-36.111111%);
    &::after { content: ''; position: absolute; inset: 0; transform: translateX(100%); background: inherit; }
  }
  svg { fill: none; }
}
.beam {
  stroke: #d8ffff;
  stroke-width: 2;
  stroke-dasharray: 5 95;
  stroke-linecap: round;
  animation: travel 5s linear infinite;
}
@keyframes travel { to { stroke-dashoffset: -100; } }
@media (prefers-reduced-motion: reduce) { .beam { display: none; } }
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
    box-shadow: 0 0 0 3px #ffb95366, 0 0 14px 4px #ff9e34;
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
    width: 7px;
    height: 7px;
    background: #ecffff;
    border-radius: 50%;
    box-shadow: 0 0 0 5px #49eeff33, 0 0 15px 4px #16ceff;
  }
  &.offline::after { background: #aaaec1; box-shadow: 0 0 0 5px #777d9744; }
  &.selected, &:hover, &:focus-visible { z-index: 1; border: 1px solid var(--accent); }
  span {
    position: absolute;
    bottom: 26px;
    white-space: nowrap;
    color: #ddffff;
    background: #081930ef;
    border: 1px solid #80ddff73;
    border-radius: 8px;
    padding: 6px 12px;
    font-size: 14px;
    pointer-events: none;
  }
}
.regions {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
  button {
    min-height: 44px;
    padding: 0 13px;
    border: 1px solid var(--line);
    border-radius: 24px;
    background: var(--glass);
    color: var(--muted);
    font-size: 14px;
    &[aria-pressed=true], &:hover { color: var(--accent); border-color: #80e9ff99; background: #67deff14; }
    small { margin-inline-start: 4px; }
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
