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
            <OrbitalScene opening :camera="camera" class="hero-earth" />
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
        <NodeMap ref="atlas" :labels="mapLabels" :locale="locale" :regions="siteConfig.nodeRegions" />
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
                  <path v-for="n in 26" :key="n"
                    :d="`M116 ${192 + n * 2} C210 ${98 - n * 3} 290 ${206 - n * 5} 380 ${23 + n * 5}`" />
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
import OrbitalScene from './OrbitalScene.vue';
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
const camera = { progress: 0, mapBounds: () => atlas.value?.mapBounds() };

const goToSection = (index) => {
  if (index < 0 || index >= sectionLabels.value.length || isTransitioning.value) return;
  const section = landingPageRef.value?.querySelectorAll('.fullpage-section')[index];
  section?.scrollIntoView({ block: 'start', behavior: reducedMotion.matches ? 'instant' : 'smooth' });
};
// Native document scroll remains the only timeline, including on touch screens.
let scrollFrame;
let lastProgress;
const ramp = (value, start, end) => {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
};
const updateScene = () => {
  scrollFrame = null;
  const page = landingPageRef.value;
  if (!page) return;
  const sections = page.querySelectorAll('.fullpage-section');
  const hero = sections[0].getBoundingClientRect();
  const middle = window.innerHeight / 2;
  currentSection.value = sections[2].getBoundingClientRect().top <= middle ? 2 : hero.bottom <= middle ? 1 : 0;
  const p = reducedMotion.matches ? 0 : Math.min(1, Math.max(0, -hero.top / hero.height));
  const style = sections[0].style;
  const map = sections[1].style;
  if (reducedMotion.matches) {
    if (lastProgress !== undefined) {
      for (const key of ['--lift', '--zoom', '--earth-opacity', '--copy-opacity', '--copy-events']) style.removeProperty(key);
      for (const key of ['--map-rise', '--map-title', '--map-opacity', '--origin', '--routes', '--cities']) {
        map.removeProperty(key);
      }
      camera.progress = 0;
      camera.resume?.();
      lastProgress = undefined;
    }
    return;
  }
  if (lastProgress === p && (p === 0 || p === 1)) return;
  if (lastProgress === 1) camera.resume?.();
  camera.progress = lastProgress = p;

  // Keep the map moving in one direction. A return spring here makes the
  // heading reverse just before the destination settles into place.
  const rise = .12 * Math.sin(Math.PI * p) ** 2;
  map.setProperty('--map-rise', -rise * hero.height + 'px');
  map.setProperty('--map-title', ramp(p, .395, .57));
  map.setProperty('--map-opacity', ramp(p, .38, .68));
  map.setProperty('--origin', ramp(p, .5, .65));
  map.setProperty('--routes', ramp(p, .53, .93));
  map.setProperty('--cities', ramp(p, .58, .83));
  style.setProperty('--lift', p * hero.height + 'px');
  style.setProperty('--zoom', ramp(p, .02, .72));
  style.setProperty('--earth-opacity', 1 - ramp(p, .38, .76));
  style.setProperty('--copy-opacity', 1 - ramp(p, .03, .34));
  style.setProperty('--copy-events', p > .31 ? 'none' : 'auto');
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
  window.addEventListener('scroll', requestScene, { passive: true });
  window.addEventListener('resize', requestScene);
  reducedMotion.addEventListener('change', requestScene);
  updateScene();
  entranceFrame = requestAnimationFrame(() => { isLoaded.value = true; });
});
onUnmounted(() => {
  disposed = true;
  plansController.abort();
  window.removeEventListener('scroll', requestScene);
  window.removeEventListener('resize', requestScene);
  reducedMotion.removeEventListener('change', requestScene);
  cancelAnimationFrame(scrollFrame);
  document.documentElement.classList.remove('landing-viewport');
  document.documentElement.style.removeProperty('--landing-background');
  themeColor.remove();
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
.fullpage-section {
  position: relative;
  min-height: 100vh;
  min-height: 100svh;
  display: grid;
  align-items: center;
  padding: calc(88px + env(safe-area-inset-top)) max(7vw, env(safe-area-inset-right)) calc(78px + env(safe-area-inset-bottom)) max(7vw, env(safe-area-inset-left));
}
.hero-container, .plans-container { width: 100%; min-width: 0; margin-inline: auto; max-width: 1240px; }
.hero-container {
  display: grid;
  grid-template-columns: 50% 50%;
  align-items: center;
}
.section-hero { --zoom: 0; }
.hero-art {
  position: absolute;
  transform: translateY(var(--lift, 0px));
  opacity: var(--earth-opacity, 1);
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  mask-image: linear-gradient(to bottom, transparent, black 14%, black 70%, transparent 92%);
}
.hero-earth {
  position: absolute;
  left: 49%;
  top: 21%;
  translate: calc(-36vw * var(--zoom)) calc(-10svh * var(--zoom));
  scale: calc(1 + .38 * var(--zoom));
  width: clamp(74vw, 91svh, 90vw);
  transform-origin: 50% 40%;
}
.hero-content:has(:focus-visible) { opacity: 1; }
.hero-content { pointer-events: var(--copy-events, auto); opacity: var(--copy-opacity, 1); grid-area: 1 / 1; min-width: 0; position: relative; }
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
  transition: border-color var(--motion-settle);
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
  &:is(:hover, :focus-within) { border-color: color-mix(in srgb, var(--metal) 55%, transparent); }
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
  background: repeating-linear-gradient(0deg, #ffffff07 0 1px, #00000006 1px 2px, transparent 2px 3px),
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
  opacity: .19;
  z-index: -2;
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
  --button: color-mix(in srgb, var(--metal) 72%, white);
  margin-top: 14px;
  width: 100%;
  min-height: 46px;
}
.landing-page .landing-plan-card .plan-btn:hover:enabled { background: color-mix(in srgb, var(--metal) 48%, white); }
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
  .landing-page :is(.primary-btn,.plan-btn):hover:enabled { background: #d9e7f5; }
  .landing-page .primary-btn:hover svg { translate: 3px 0; }
  .landing-page .secondary-btn:hover svg { translate: 0 3px; }
}
@media (max-width: 900px) {
  .landing-header { top: calc(15px + env(safe-area-inset-top)); left: max(20px, env(safe-area-inset-left)); right: max(20px, env(safe-area-inset-right)); }
  .brand-mark { font-size: 15px; gap: 8px; img { width: 26px; height: 26px; } }
  .landing-tools { gap: 8px; }
  .section-links, .landing-page .enter-btn, .page-indicators { display: none; }
  .fullpage-section { padding-inline: max(24px,env(safe-area-inset-left)) max(24px,env(safe-area-inset-right)); }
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
    translate: -50% calc(-27svh * var(--zoom));
    top: 50svh;
    transform-origin: 50% 32%;
  }
  .hero-content { width: 100%; }
  .site-title { font-size: clamp(32px, 10.6vw, 72px); }
  .landing-text { margin: 22px auto 28px; font-size: 16px; line-height: 1.5; }
  .hero-actions { justify-content: center; gap: 18px; }
  .landing-page :is(.primary-btn,.secondary-btn) { font-size: 14px; gap: 8px; min-height: 46px; }
  .section-map, .section-plans { padding-block: calc(52px + env(safe-area-inset-top)) calc(52px + env(safe-area-inset-bottom)); }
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
  .is-loaded .hero-earth { animation: earth-approach 2.4s cubic-bezier(.16,.7,.23,1) both; }
  @keyframes earth-approach { from { transform: scale(.95); } }
  .is-loaded .hero-content { animation: hero-in .65s ease-out backwards; }
  @keyframes hero-in { from { opacity: 0; transform: translateY(12px); } }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { transition: none !important; }
}
</style>
