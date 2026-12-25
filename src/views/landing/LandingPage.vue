<template>
  <div class="landing-page dark-theme" :class="{ 'is-loaded': isLoaded }" ref="landingPageRef">
    
    <header class="landing-header">
      <div class="brand-mark">
        <img v-if="siteConfig.showLogo" src="/images/logo.png" alt="" width="32" height="32"/>
        <span>{{ siteConfig.siteName }}</span>
      </div>
      <div class="landing-tools">
        <nav class="section-links">
          <button @click="goToSection(1)">{{ mapLabels.title }}</button>
          <button @click="goToSection(2)">{{ $t('landing.viewPlans') }}</button>
        </nav>
        <LanguageSelector globe />
        <button class="enter-btn" @click="navigateToLogin">
          {{ $t('common.login') }}
        </button>
      </div>
    </header>

    <!-- 全屏分页滚动容器 -->
    <div class="sections-wrapper">
      
      <!-- 第一屏：Hero -->
      <section class="fullpage-section section-hero">
        <div class="hero-container">
          <div class="hero-art">
            <div ref="startFrame" class="hero-earth" aria-hidden="true"></div>
          </div>
          <div class="hero-content">
            <h1 class="site-title">
              <span class="title-text">{{ siteConfig.siteName }}</span>
            </h1>
            <p class="landing-text" :lang="locale">{{ $t('landing.mainText') }}</p>
            <div class="hero-actions">
              <button class="primary-btn" @click="navigateToLogin">{{ $t('landing.enterPanel') }}<IconArrowRight :size="18" /></button>
              <button class="secondary-btn" @click="goToSection(2)">{{ $t('landing.viewPlans') }}<IconChevronDown :size="17" /></button>
            </div>
          </div>
        </div>
      </section>

      <section class="fullpage-section section-map">
        <div class="map-track">
          <div class="map-stage">
            <NodeMap ref="atlas" :camera="camera" :labels="mapLabels" :locale="locale" :regions="siteConfig.nodeRegions" />
          </div>
        </div>
      </section>

      <!-- 第三屏：套餐页 -->
      <section class="fullpage-section section-plans">
        <div class="plans-container">
          <h2 class="intro-title">{{ $t('landing.plansTitle') }}</h2>
          <p class="intro-subtitle">{{ $t('landing.plansSubtitle') }}</p>
          
          <div v-if="plansLoading" class="plans-state" role="status">{{ $t('shop.loading') }}</div>
          <div v-else-if="plansError" class="plans-state" role="alert">
            <p>{{ $t('landing.plansRefreshFailed') }}</p>
            <button class="plan-btn" :disabled="plansLoading" @click="loadPlans">{{ $t('common.retry') }}</button>
          </div>
          <div v-if="!plansLoading && !plans.length && !plansError" class="plans-state" role="status">{{ $t('shop.no_plans_found') }}</div>
          <div v-if="plans.length > 1" class="plan-controls">
            <button :aria-label="mapLabels.previous" @click="movePlan(-1)"><IconArrowLeft :size="18" /></button>
            <button :aria-label="mapLabels.next" @click="movePlan(1)"><IconArrowRight :size="18" /></button>
          </div>
          <div v-if="plans.length" ref="planGrid" class="plans-grid">
            <article class="landing-plan-card" v-for="plan in plans" :key="plan.id" :data-metal="plan.metal">
              <div class="plan-face">
                <svg class="engraving" viewBox="0 0 360 166" preserveAspectRatio="none" aria-hidden="true">
                  <path v-for="n in 18" :key="n"
                    :d="`M72 ${190 + n * 3} Q200 ${36 + n * 4} 380 ${63 + n * 5}`" />
                </svg>
                <img v-if="siteConfig.showLogo" class="plan-seal" src="/images/logo.png" alt="" width="84" height="84">
                <h3 class="plan-name">{{ plan.name }}</h3>
                <div class="plan-price">
                  <span class="currency">¥</span>
                  <span class="amount">{{ plan.price }}</span>
                  <span class="period">{{ $t(`shop.plan.periods.${plan.period}`) }}</span>
                </div>
              </div>
              <ul class="plan-features-list">
                <li v-if="plan.transfer_enable != null">
                  <IconCheck :size="18" class="check-icon" />
                  <span>{{ $t('payment.traffic') }}: {{ plan.transfer_enable }} GB</span>
                </li>
                <li v-if="plan.speed_limit > 0">
                  <IconCheck :size="18" class="check-icon" />
                  <span>{{ plan.speed_limit }} Mbps</span>
                </li>
                <li>
                  <IconCheck :size="18" class="check-icon" />
                  <span>{{ $t('dashboard.deviceLimit') }}: {{ plan.device_limit > 0 ? plan.device_limit : $t('dashboard.unlimited') }}</span>
                </li>
              </ul>
              <p v-if="plan.intro && !sharedIntros.has(plan.intro)" class="plan-intro">{{ plan.intro }}</p>
              <details v-if="plan.description" class="plan-details">
                <summary>{{ $t('common.viewDetails') }} <IconChevronDown :size="16" /></summary>
                <div class="plan-description" v-html="plan.description"></div>
              </details>
              <button class="plan-btn" :disabled="plan.soldOut" @click="navigateToLogin">
                {{ $t(plan.soldOut ? 'shop.plan.sold_out_btn' : 'landing.buyNow') }}
                <IconArrowRight v-if="!plan.soldOut" :size="17" />
              </button>
            </article>
          </div>
        </div>
      </section>

    </div>
    
    <!-- 分页指示器 -->
    <nav class="page-indicators" :aria-label="$t('landing.mainText')">
      <button v-for="(label, index) in sectionLabels" :key="index" class="indicator-dot" :class="{ active: currentSection === index }" :aria-label="label" :aria-current="currentSection === index ? 'step' : undefined" @click="goToSection(index)"></button>
    </nav>

    <!-- 页面过渡遮罩 -->
    <div class="page-transition-mask" :class="{ 'active': isTransitioning }"></div>
  </div>
</template>

<script setup>
import { computed, ref, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import DOMPurify from 'dompurify';
import { fetchGuestPlans } from '@/api/guest';
import { normalizeLandingPlans, planMetal } from './composables/landingPlans';
import plansSnapshot from './composables/landingPlansSnapshot.json';
import { SITE_CONFIG } from '@/utils/baseConfig';
import { useI18n } from 'vue-i18n';
import mapMessages from '@/i18n/nodeMap';
import NodeMap from './NodeMap.vue';
import LanguageSelector from '@/components/common/LanguageSelector.vue';
import { IconChevronDown, IconArrowLeft, IconArrowRight, IconCheck } from '@tabler/icons-vue';

const router = useRouter();
// Only the landing route owns the document scroll and browser tint.
const themeColor = document.createElement('meta');
themeColor.name = 'theme-color';
themeColor.content = '#050608';
const siteConfig = SITE_CONFIG;
const landingPageRef = ref(null);
const isLoaded = ref(false);
const currentSection = ref(0);
const isTransitioning = ref(false);
const { locale, t } = useI18n({ useScope: 'global' });
const mapLabels = computed(() => mapMessages[locale.value] || mapMessages['en-US']);
const sectionLabels = computed(() => [
  t('landing.mainText'), mapLabels.value.title, t('landing.plansTitle')
]);
const preparePlans = catalog => normalizeLandingPlans(catalog).map(plan => {
  // Catalog descriptions may contain full HTML documents; keep only safe text markup.
  const description = DOMPurify.sanitize(plan.content || '', {
    ALLOWED_TAGS: ['p', 'ul', 'ol', 'li', 'strong', 'b', 'em', 'br'],
    ALLOWED_ATTR: []
  });
  const intro = new DOMParser().parseFromString(description, 'text/html').querySelector('p')?.textContent || '';
  return { ...plan, description, intro, metal: planMetal(plan.name) };
});
// Verified public catalog from 2026-11-13, used if the public API is unavailable.
const plans = ref(preparePlans(plansSnapshot));
// Repeated catalog copy remains accessible inside each plan's details.
const sharedIntros = computed(() => {
  const seen = new Set();
  const repeated = new Set();
  for (const { intro } of plans.value) {
    if (seen.has(intro)) repeated.add(intro);
    seen.add(intro);
  }
  return repeated;
});
const planGrid = ref(null);
const movePlan = direction => {
  const grid = planGrid.value;
  if (!grid?.children.length) return;
  const cards = Array.from(grid.children);
  const center = grid.getBoundingClientRect().left + grid.clientWidth / 2;
  const distances = cards.map(card => {
    const { left, width } = card.getBoundingClientRect();
    return Math.abs(left + width / 2 - center);
  });
  const current = distances.indexOf(Math.min(...distances));
  const next = (current + direction + cards.length) % cards.length;
  const target = cards[next].getBoundingClientRect();
  grid.scrollBy({
    left: target.left + target.width / 2 - center,
    behavior: reducedMotion.matches ? 'instant' : 'smooth'
  });
};
const plansLoading = ref(true);
const plansError = ref(false);
let disposed = false;
const plansController = new AbortController();
const loadPlans = async () => {
  plansLoading.value = true;
  plansError.value = false;
  try {
    const response = await fetchGuestPlans(plansController.signal);
    if (!disposed) plans.value = preparePlans(response.data);
  } catch {
    if (!disposed) plansError.value = true;
  } finally {
    if (!disposed) plansLoading.value = false;
  }
};
let transitionTimer;
let entranceFrame;

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const atlas = ref(null);
const startFrame = ref(null);
const mobile = matchMedia('(max-width: 900px), (pointer: coarse)');
const home = mobile.matches ? [135, 18] : [151, 32];
const camera = { progress: 0, home, lon: home[0], lat: home[1] };
let layoutObserver;

const goToSection = (index) => {
  if (index < 0 || index >= sectionLabels.value.length || isTransitioning.value) return;
  const section = landingPageRef.value?.querySelectorAll('.fullpage-section')[index];
  section?.scrollIntoView({ block: 'start', behavior: reducedMotion.matches ? 'instant' : 'smooth' });
};
// Native document scroll remains the only timeline, including on touch screens.
let scrollFrame;
let scrollEnd;
let frames;
const nativeFlight = CSS.supports('animation-timeline: scroll(root block)') &&
  CSS.supports('animation-range: 0px 100px') && CSS.supports('animation-duration: auto');
const measureScene = () => {
  frames = null;
  requestScene();
};
const onScroll = () => {
  if (mobile.matches && !reducedMotion.matches) {
    if (!camera.scrolling) {
      camera.scrolling = true;
      landingPageRef.value?.classList.add('is-scrolling');
    }
    clearTimeout(scrollEnd);
    scrollEnd = setTimeout(() => {
      camera.scrolling = false;
      landingPageRef.value?.classList.remove('is-scrolling');
      if (camera.traveling) {
        camera.traveling = false;
        camera.invalidate?.();
      }
    }, 180);
  }
  requestScene();
};

const ramp = (value, start, end) => {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
};
const updateScene = now => {
  scrollFrame = null;
  const page = landingPageRef.value;
  if (!page) return;
  // Measure once per layout. Reading scrollY avoids forcing layout on every swipe.
  const scroll = window.scrollY;
  const reduced = reducedMotion.matches;
  if (!frames) {
    const sections = page.querySelectorAll('.fullpage-section');
    const hero = sections[0].getBoundingClientRect();
    const start = startFrame.value.getBoundingClientRect();
    const end = atlas.value?.frame()?.getBoundingClientRect();
    if (!end?.width || !hero.height) return;
    const flight = sections[1].querySelector('.flight');
    const top = scroll + hero.top;
    const dx = start.left - end.left;
    const pin = mobile.matches && !reduced;
    const native = nativeFlight && pin;
    const stage = sections[1].querySelector('.map-stage');
    // Measure within the stage, independent of its current scroll offset.
    const dy = pin ? (start.top - hero.top) - (end.top - stage.getBoundingClientRect().top)
                   : start.top - end.top + .95 * hero.height;
    const ratio = start.width / end.width;
    sections[1].classList.toggle('pinned-map', pin && !native);
    sections[1].style.setProperty('--track-height', hero.height + 'px');
    flight.classList.toggle('scroll-flight', native);
    const copy = sections[0].querySelector('.hero-content');
    for (const layer of [copy, stage, sections[1].querySelector('.atlas')]) {
      layer.classList.toggle('scroll-copy', native);
      if (native) {
        layer.style.setProperty('--flight-start', top + 'px');
        layer.style.setProperty('--flight-end', top + hero.height + 'px');
      }
    }
    if (native) {
      flight.style.removeProperty('transform');
      flight.style.setProperty('--flight-from', `translate3d(${dx}px,${dy}px,0) scale(${ratio})`);
      sections[0].style.removeProperty('--copy-opacity');
      for (const key of ['--origin', '--routes', '--cities', '--list-opacity', '--network-copy']) sections[1].style.removeProperty(key);
    }
    frames = { flight, native, pin, dx, dy, ratio, top, height: hero.height,
      lowerEdge: (hero.bottom - start.top) / start.width,
      plansTop: scroll + sections[2].getBoundingClientRect().top,
      style: sections[0].style, map: sections[1].style };
  }
  const { top, height, dx, dy, ratio, lowerEdge, style, map } = frames;
  const middle = scroll + window.innerHeight / 2;
  currentSection.value = frames.plansTop <= middle ? 2 : top + height <= middle ? 1 : 0;
  const p = Math.min(1, Math.max(0, (scroll - top) / height));
  if (p === frames.lastProgress) return;
  frames.lastProgress = p;
  const progress = reduced ? 1 : p;
  const t = ramp(progress, .02, .97);
  if (!frames.native) {
    const remaining = progress <= .9 ? .95 - progress : 5 * (1 - progress) ** 2;
    const y = dy * (1 - t) - (frames.pin ? 0 : remaining * height);
    frames.flight.style.setProperty('--sun-opacity', 1 - ramp(progress, .12, .62));
    const scale = 1 + (ratio - 1) * (1 - t);
    frames.flight.style.transform = `translate3d(${dx * (1 - t)}px,${y}px,0) scale(${scale})`;
  }
  const fade = (.15 + lowerEdge) / 1.3;
  camera.surfaceEnd = fade + (1.2 - fade) * t;
  map.setProperty('--map-visibility', progress > .47 ? 'visible' : 'hidden');
  // Hold the list back until the shrinking globe clears its first row.
  map.setProperty('--list-visibility', progress > (frames.pin ? .83 : .47) ? 'visible' : 'hidden');
  map.setProperty('--list-events', !frames.pin || progress >= .92 ? 'var(--interaction)' : 'none');
  if (!frames.native) {
    map.setProperty('--network-copy', ramp(progress, .47, .86));
    map.setProperty('--list-opacity', frames.pin ? ramp(progress, .83, 1) : 'var(--network-copy)');
    style.setProperty('--copy-opacity', reduced ? 1 : 1 - ramp(p, .04, .39));
    map.setProperty('--origin', ramp(progress, .66, .76));
    map.setProperty('--routes', ramp(progress, .68, .98));
    map.setProperty('--cities', ramp(progress, .72, .91));
  }
  map.setProperty('--interaction', progress >= .73 ? 'auto' : 'none');
  style.setProperty('--copy-events', !reduced && p > .36 ? 'none' : 'auto');
  if (camera.progress !== progress || now == null) {
    camera.progress = progress;
    if (camera.scrolling) camera.traveling = true;
    camera.invalidate?.(now);
  }
};
const requestScene = () => {
  if (scrollFrame == null) scrollFrame = requestAnimationFrame(updateScene);
};
const navigateToLogin = () => {
  if (isTransitioning.value) return;
  isTransitioning.value = true;
  transitionTimer = setTimeout(async () => {
    try { await router.push('/login'); }
    finally { if (!disposed) isTransitioning.value = false; }
  }, reducedMotion.matches ? 0 : 140);
};

onMounted(() => {
  document.documentElement.style.setProperty('--landing-background', themeColor.content);
  document.head.prepend(themeColor);
  document.documentElement.classList.add('landing-viewport');
  loadPlans();
  layoutObserver = new ResizeObserver(measureScene);
  layoutObserver.observe(startFrame.value);
  layoutObserver.observe(atlas.value.frame());
  layoutObserver.observe(landingPageRef.value);
  layoutObserver.observe(landingPageRef.value.querySelector('.section-map'));
  layoutObserver.observe(landingPageRef.value.querySelector('.section-hero'));
  window.addEventListener('scroll', onScroll, { passive: true });
  mobile.addEventListener('change', measureScene);
  reducedMotion.addEventListener('change', measureScene);
  updateScene();
  entranceFrame = requestAnimationFrame(() => { isLoaded.value = true; });
});
onUnmounted(() => {
  disposed = true;
  plansController.abort();
  layoutObserver?.disconnect();
  window.removeEventListener('scroll', onScroll);
  mobile.removeEventListener('change', measureScene);
  reducedMotion.removeEventListener('change', measureScene);
  cancelAnimationFrame(scrollFrame);
  document.documentElement.classList.remove('landing-viewport');
  document.documentElement.style.removeProperty('--landing-background');
  themeColor.remove();
  clearTimeout(scrollEnd);
  clearTimeout(transitionTimer);
  cancelAnimationFrame(entranceFrame);
});
</script>

<style>
/* Let browser chrome respond to document scrolling, including on touch devices. */
html.landing-viewport,
html.landing-viewport body,
html.landing-viewport #app {
  height: auto;
  overflow: visible;
  background-color: var(--landing-background);
}
html.landing-viewport {
  scroll-behavior: auto;
}
</style>

<style lang="scss" scoped>
.landing-page {
  color-scheme: dark;
  --ink: #f5f5f7;
  --muted: #a7acb5;
  --accent: #b4d2ef;
  --sky-stars: #c5d8f0;
  --line: #ffffff24;
  --glass: #ffffff08;
  --button-text: #090b0e;
  --button: #f5f5f7;
  position: relative;
  overflow-x: clip;
  background: var(--landing-background);
  color: var(--ink);
  button { font: inherit; color: inherit; }
  :is(button, summary):focus-visible { outline: 2px solid var(--accent); outline-offset: 4px; }
}
.landing-header {
  position: absolute;
  z-index: 20;
  top: calc(24px + env(safe-area-inset-top));
  left: max(6vw, env(safe-area-inset-left));
  right: max(6vw, env(safe-area-inset-right));
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}
.brand-mark, .landing-tools, .hero-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}
.brand-mark {
  min-width: 0;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: -.035em;
  span { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  img { flex: none; }
}
.section-links {
  display: flex;
  align-items: center;
  gap: 24px;
  margin-inline-end: 16px;
  color: var(--muted);
  font-size: 14px;
  button { padding: 10px 0; transition: color .2s; }
  button:hover { color: white; }
}
.landing-tools {
  flex: none;
}
.section-hero, .map-stage, .section-plans {
  position: relative;
  min-height: 100vh;
  min-height: 100svh;
  display: grid;
  align-items: center;
  padding: calc(88px + env(safe-area-inset-top)) max(7vw, env(safe-area-inset-right)) calc(78px + env(safe-area-inset-bottom)) max(7vw, env(safe-area-inset-left));
}
// Keep the canvas in document flow under Safari's toolbar. Sticky layers
// are clipped there, so offset the stage on the globe's own scroll timeline.
.section-map { display: flow-root; }
.map-stage {
  pointer-events: var(--interaction, none);
  &.scroll-copy {
    animation: hold-stage auto linear both;
    animation-timeline: scroll(root block);
    animation-range: var(--flight-start) var(--flight-end);
  }
}
@keyframes hold-stage {
  from { transform: translate3d(0, calc(-1 * var(--track-height)), 0); }
  to { transform: translate3d(0, 0, 0); }
}
// Fallback for browsers without scroll timelines.
.pinned-map {
  .map-track {
    margin-top: calc(-1 * var(--track-height));
    &::after { content: ''; display: block; height: var(--track-height); pointer-events: none; }
  }
  .map-stage { position: sticky; top: 0; }
}
.hero-container, .plans-container { width: 100%; min-width: 0; margin-inline: auto; max-width: 1240px; }
.hero-container {
  display: grid;
  grid-template-columns: 50% 50%;
  align-items: center;
}

.hero-art {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  mask-image: linear-gradient(to bottom, transparent, black 14%, black 70%, transparent 92%);
}
.hero-earth {
  position: absolute;
  left: 49%;
  top: 21%;
  aspect-ratio: 1;
  width: clamp(74vw, 91svh, 90vw);
}
.hero-content:has(:focus-visible) { opacity: 1; }
.hero-content { z-index: 2; pointer-events: var(--copy-events, auto); opacity: var(--copy-opacity, 1); grid-area: 1 / 1; min-width: 0; position: relative; }
.site-title {
  margin: 0;
  font-size: clamp(60px, 7.4vw, 112px);
  font-weight: 550;
  line-height: 1;
  letter-spacing: -.05em;
  overflow-wrap: anywhere;
  text-wrap: balance;
}
.title-text { display: block; }
.landing-text {
  font-size: clamp(17px, 1.55vw, 22px);
  max-width: 24em;
  line-height: 1.6;
  margin: 22px 0 40px;
  color: #c3c7ce;
  &:lang(zh) { letter-spacing: .16em; }
  text-wrap: balance;
}
.hero-actions { flex-wrap: wrap; gap: 24px; }
.landing-page :is(.primary-btn,.secondary-btn,.enter-btn,.plan-btn) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  min-height: 52px;
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 12px 24px;
  font-size: 15px;
  font-weight: 600;
  background: var(--glass);
  transition: border-color var(--motion-quick), scale var(--motion-quick) var(--ease-out), background-color var(--motion-quick);
  svg { flex: none; transition: translate .2s ease; }
  &:active:enabled { scale: .98; }
}
.landing-page .enter-btn { min-height: 40px; padding: 8px 18px; font-size: 13px; gap: 10px; }
.landing-page :is(.primary-btn, .plan-btn:enabled) {
  background: var(--button);
  color: var(--button-text);
  border-color: transparent;
}
.landing-page .secondary-btn {
  background: transparent;
  border-color: transparent;
  padding-inline: 4px;
  gap: 9px;
  font-weight: 500;
}
.plans-container { max-width: 1120px; }
.intro-title {
  font-size: clamp(32px, 3.5vw, 52px);
  font-weight: 600;
  letter-spacing: -.035em;
  line-height: 1.2;
  text-wrap: balance;
}
.intro-subtitle { color: var(--muted); max-width: 620px; margin: 14px 0 36px; line-height: 1.7; text-wrap: pretty; }
.plans-grid {
  display: grid;
  gap: clamp(14px, 1.5vw, 22px);
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 248px), 1fr));
}
.plan-controls { display: none; }
.landing-plan-card {
  --pad: clamp(20px, 2vw, 28px);
  --metal: #bccada;
  --face-ink: #152131;
  --alloy: #8f9eae, #e8eef6 30%, #acbac9 60%, #ced8e3 82%, #8598ac;
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 0 var(--pad) var(--pad);
  border-radius: 19px;
  border: 1px solid color-mix(in srgb, var(--metal) 20%, transparent);
  background: linear-gradient(165deg, color-mix(in srgb, var(--metal) 7%, #0b0d11), #0b0d10 80%);
  box-shadow: inset 0 1px #ffedc680, 0 16px 40px #0003;
  transition: border-color var(--motion-settle), box-shadow var(--motion-settle);
  overflow-wrap: anywhere;
  &[data-metal="gold"] {
    --metal: #e9c58d;
    --face-ink: #32200e;
    --alloy: #b99862, #ffebc4 30%, #d7b37b 60%, #f4d8aa 82%, #b18b51;
  }
  &[data-metal="titanium"] {
    --metal: #abc8e7;
    --face-ink: #f5f8ff;
    --alloy: #192332, #445368 30%, #202c40 60%, #344359 82%, #152031;
  }
  &:is(:hover, :focus-within) {
    border-color: #f8d59b99;
    box-shadow: 0 12px 44px #ecad5412, inset 0 -12px 32px #ffd99606;
  }
}
.plan-face {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 22px;
  min-height: 164px;
  margin: 0 calc(-1 * var(--pad)) 0;
  padding: 24px var(--pad);
  border-radius: 19px 19px 0 0;
  color: var(--face-ink);
  background:
    radial-gradient(ellipse 58% 74% at 83% 41%, #fff3ce52, transparent 78%),
    linear-gradient(0deg, #ffffff07 0 1px, #00000006 1px 2px, transparent 2px) 0 0 / 100% 3px,
    linear-gradient(119deg, var(--alloy));
  box-shadow: inset 0 1px 0 #ffffff66, inset 0 -1px 0 #0002;
  &::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: -1;
    background: linear-gradient(110deg, transparent 30%, #fff4 49%, transparent 66%);
    transform: translateX(-100%);
  }
}
.engraving {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  fill: none;
  stroke: var(--face-ink);
  stroke-width: .65;
  opacity: .21;
  z-index: -2;
  path:first-child { stroke: #fff3d2; stroke-width: 2; }
}
.plan-seal {
  position: absolute;
  right: 5%;
  bottom: 5%;
  width: 27%;
  height: auto;
  opacity: .38;
  mix-blend-mode: multiply;
  z-index: -1;
}
[data-metal="titanium"] .plan-seal { mix-blend-mode: screen; }
@media (prefers-reduced-motion: no-preference) {
  .landing-plan-card:is(:hover, :focus-within) .plan-face::after {
    animation: metal-sheen 1.1s var(--ease-out);
  }
  @keyframes metal-sheen { to { transform: translateX(100%); } }
}
.plan-intro { text-wrap: balance; }
.plan-intro, .plan-details { color: var(--muted); font-size: 14px; line-height: 1.75; margin-top: 10px; }
.plans-state { margin: 20px auto; max-width: 500px; color: var(--muted); }
.plans-state .plan-btn { margin-top: 12px; }
.plan-name { font-size: clamp(17px, 1.5vw, 20px); letter-spacing: -.025em; font-weight: 650; line-height: 1.35; }
.plans-grid .landing-plan-card:only-child { max-width: 420px; width: 100%; justify-self: center; }
.plan-price { display: flex; gap: 5px; align-items: baseline; flex-wrap: wrap; font-variant-numeric: tabular-nums; }
.amount { font-size: clamp(40px, 4vw, 54px); font-weight: 600; letter-spacing: -.045em; line-height: 1; }
.currency { font-size: 20px; }
.period { font-size: 14px; font-weight: 500; }
.plan-features-list {
  padding-top: 24px;
  margin-bottom: auto;
  li { display: flex; gap: 9px; align-items: center; margin-bottom: 12px; font-size: 14px; }
}
.check-icon { color: var(--metal); flex: none; }
.plan-details {
  summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    cursor: pointer;
    min-height: 44px;
    list-style: none;
    &::-webkit-details-marker { display: none; }
    svg { transition: transform .2s; }
  }
  &[open] summary svg { transform: rotate(180deg); }
}
.plan-description { margin-top: 10px; }
.landing-plan-card .plan-btn {
  --button: linear-gradient(110deg, #ebcb97, #fff0d2 48%, #efd2a4);
  position: relative;
  isolation: isolate;
  &:enabled::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: -1;
    border-radius: inherit;
    background: #ffffff38;
    opacity: 0;
    pointer-events: none;
    transition: opacity var(--motion-quick);
  }
  margin-top: 14px;
  width: 100%;
  min-height: 46px;
}
.plan-btn:disabled { color: var(--muted); opacity: .6; cursor: not-allowed; }
.page-indicators {
  position: fixed;
  right: max(1.6vw, env(safe-area-inset-right));
  top: 50%;
  transform: translateY(-50%);
  display: grid;
  z-index: 10;
}
.indicator-dot {
  width: 30px;
  height: 36px;
  display: grid;
  place-items: center;
  &::after { content: ''; width: 3px; height: 3px; background: var(--muted); border-radius: 4px; opacity: .5; transition: height .2s; }
  &.active::after { height: 14px; background: var(--ink); opacity: .8; }
}
.page-transition-mask { position: fixed; inset: 0; z-index: 100; background: var(--landing-background); pointer-events: none; opacity: 0; transition: opacity var(--motion-quick) var(--ease-out); &.active { opacity: 1; pointer-events: auto; } }
@media (hover: hover) {
  .landing-page .enter-btn:hover { border-color: #ffffff52; }
  .landing-page :is(.primary-btn,.plans-state .plan-btn):hover:enabled { background: #d9e7f5; }
  .landing-plan-card .plan-btn:hover:enabled::before { opacity: 1; }
  .landing-page .primary-btn:hover svg { translate: 3px 0; }
  .landing-page .secondary-btn:hover svg { translate: 0 3px; }
}
@media (max-width: 900px) {
  .landing-header { top: calc(15px + env(safe-area-inset-top)); left: max(20px, env(safe-area-inset-left)); right: max(20px, env(safe-area-inset-right)); }
  .brand-mark { font-size: 15px; gap: 8px; img { width: 26px; height: 26px; } }
  .landing-tools { gap: 8px; }
  .section-links, .landing-page .enter-btn, .page-indicators { display: none; }
  .section-hero, .map-stage, .section-plans { padding-inline: max(24px,env(safe-area-inset-left)) max(24px,env(safe-area-inset-right)); }
  .section-hero {
    align-items: start;
    padding-top: calc(clamp(102px, 18svh, 200px) + env(safe-area-inset-top));
    padding-bottom: max(52svh, env(safe-area-inset-bottom));
  }
  .hero-container { display: flex; flex-direction: column; text-align: center; }
  .hero-art {
    top: auto;
    height: 100svh;
    mask-image: linear-gradient(transparent, black 28%, black 72%, transparent);
  }
  .hero-earth {
    width: max(161vw, 86svh);
    left: 50%;
    translate: -50% 0;
    top: 50svh;
  }
  .hero-content { width: 100%; }
  .site-title { font-size: clamp(32px, 10.6vw, 72px); }
  .landing-text { margin: 22px auto 28px; font-size: 16px; line-height: 1.5; }
  .hero-actions { justify-content: center; gap: 18px; }
  .landing-page :is(.primary-btn,.secondary-btn) { font-size: 14px; gap: 8px; min-height: 46px; }
  .map-stage, .section-plans { padding-block: calc(52px + env(safe-area-inset-top)) calc(52px + env(safe-area-inset-bottom)); }
  .intro-subtitle { font-size: 14px; margin: 12px 0 24px; }
  .plan-controls {
    display: flex;
    gap: 8px;
    justify-content: flex-end;
    margin: -8px 0 12px;
    button {
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
      border-radius: 50%;
      border: 1px solid var(--line);
      background: var(--glass);
    }
  }
  .plans-grid { display: flex; scrollbar-width: none; overflow-x: auto; scroll-snap-type: x mandatory; gap: 12px; padding: 2px 0 14px; }
  .plan-face { min-height: 144px; padding-block: 20px; }
  .plans-grid::-webkit-scrollbar { display: none; }
  .landing-plan-card { flex: 0 0 min(91%,360px); scroll-snap-align: center; }
  .landing-plan-card:only-child { margin: auto; flex-basis: min(100%,420px); }
}
@media (max-width: 360px) {
  .hero-actions { gap: 8px; }
  .landing-page :is(.primary-btn,.secondary-btn) { padding-inline: 11px; gap: 6px; }
}
@media (prefers-reduced-motion: no-preference) {
  .is-loaded .hero-content:not(.scroll-copy),
  .is-loaded .hero-content.scroll-copy > * { animation: hero-in .65s ease-out backwards; }
  .hero-content.scroll-copy {
    animation: leave-hero auto linear both;
    animation-timeline: scroll(root block);
    animation-range: var(--flight-start) var(--flight-end);
  }
  @keyframes leave-hero {
    0%, 4% { opacity: 1; animation-timing-function: cubic-bezier(.33333, 0, .66667, 1); }
    39%, 100% { opacity: 0; }
  }
  @keyframes hero-in { from { opacity: 0; transform: translateY(12px); } }
}
@media (prefers-reduced-motion: reduce) {
  .hero-earth { background: url('@/assets/images/earth-night.jpg') center / cover; border-radius: 50%; }
  *, *::before, *::after { transition: none !important; }
}
</style>
