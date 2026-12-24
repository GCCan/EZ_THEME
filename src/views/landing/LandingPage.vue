<template>
  <div class="landing-page dark-theme" :class="{ 'is-loaded': isLoaded }" ref="landingPageRef">
    
    <header class="landing-header">
      <div class="brand-mark">
        <img v-if="siteConfig.showLogo" src="/images/logo.png" alt="" width="32" height="32"/>
        <span>{{ siteConfig.siteName }}</span>
      </div>
      <div class="landing-tools">
        <nav class="section-links">
          <button @click="goToSection(1)">{{ $t('landing.introTitle') }}</button>
          <button @click="goToSection(2)">{{ mapLabels.title }}</button>
          <button @click="goToSection(3)">{{ $t('landing.viewPlans') }}</button>
        </nav>
        <LanguageSelector />
        <button class="enter-btn" @click="navigateToLogin">
          {{ $t('landing.enterPanel') }} <IconArrowRight :size="16" />
        </button>
      </div>
    </header>

    <!-- 全屏分页滚动容器 -->
    <div class="sections-wrapper">
      
      <!-- 第一屏：Hero -->
      <section class="fullpage-section section-hero">
        <div class="hero-container">
          <div class="hero-art"><OrbitalScene class="hero-earth" /></div>
          <div class="hero-content">
            <h1 class="site-title">
              <span class="title-text">{{ siteConfig.siteName }}</span>
            </h1>
            <p class="landing-text">{{ $t('landing.mainText') }}</p>
            <div class="hero-actions">
              <button class="primary-btn" @click="navigateToLogin">{{ $t('landing.enterPanel') }}<IconArrowRight :size="18" /></button>
              <button class="secondary-btn" @click="goToSection(3)">{{ $t('landing.viewPlans') }}<IconChevronDown :size="17" /></button>
            </div>
            <div class="hero-highlights">
              <span v-for="feature in features" :key="feature.titleKey"><component :is="feature.icon" :size="15" />{{ $t(feature.titleKey) }}</span>
            </div>
          </div>
        </div>
        <button class="next-section" @click="goToSection(1)">
          {{ $t('landing.scrollMore') }} <IconChevronDown :size="18"/>
        </button>
      </section>

      <!-- 第二屏：介绍页 -->
      <section class="fullpage-section section-intro">
        <div class="intro-container">
          <h2 class="intro-title">{{ $t('landing.introTitle') }}</h2>
          <p class="intro-subtitle">{{ $t('landing.introSubtitle') }}</p>
          
          <div class="features-grid">
            <article v-for="feature in features" :key="feature.kind" class="feature-card" :class="'feature-' + feature.kind">
              <FeatureArt class="feature-art" :kind="feature.kind" />
              <div class="feature-copy">
                <h3 class="feature-title">{{ $t(feature.titleKey) }}</h3>
                <p class="feature-desc">{{ $t(feature.descKey) }}</p>
              </div>
            </article>
          </div>

        </div>
      </section>

      <section class="fullpage-section section-map">
        <NodeMap :labels="mapLabels" :locale="locale" :regions="siteConfig.nodeRegions" />
      </section>

      <!-- 第四屏：套餐页 -->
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
            <div class="landing-plan-card" v-for="plan in plans" :key="plan.id">
              <h3 class="plan-name">
                <span class="plan-mark" aria-hidden="true"><i></i><i></i><i></i></span>
                {{ plan.name }}
              </h3>
              <div class="plan-price">
                <span class="currency">¥</span>
                <span class="amount">{{ plan.price }}</span>
                <span class="period">{{ $t(`shop.plan.periods.${plan.period}`) }}</span>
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
            </div>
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
import { normalizeLandingPlans } from './composables/landingPlans';
import plansSnapshot from './composables/landingPlansSnapshot.json';
import { SITE_CONFIG } from '@/utils/baseConfig';
import { useI18n } from 'vue-i18n';
import mapMessages from '@/i18n/nodeMap';
import NodeMap from './NodeMap.vue';
import FeatureArt from './FeatureArt.vue';
import OrbitalScene from './OrbitalScene.vue';
import LanguageSelector from '@/components/common/LanguageSelector.vue';
import { IconChevronDown, IconArrowLeft, IconArrowRight, IconBolt, IconWorld, IconShieldLock, IconCheck } from '@tabler/icons-vue';

const router = useRouter();
// Only the landing route owns the document scroll and browser tint.
const themeColor = document.createElement('meta');
themeColor.name = 'theme-color';
themeColor.content = '#080e21';
const siteConfig = SITE_CONFIG;
const landingPageRef = ref(null);
const isLoaded = ref(false);
const currentSection = ref(0);
const isTransitioning = ref(false);
const { locale, t } = useI18n({ useScope: 'global' });
const mapLabels = computed(() => mapMessages[locale.value] || mapMessages['en-US']);
const sectionLabels = computed(() => [
  t('landing.mainText'), t('landing.introTitle'), mapLabels.value.title, t('landing.plansTitle')
]);
const features = [
  { kind: 'speed', icon: IconBolt, titleKey: 'landing.featureSpeed', descKey: 'landing.featureSpeedDesc' },
  { kind: 'global', icon: IconWorld, titleKey: 'landing.featureGlobal', descKey: 'landing.featureGlobalDesc' },
  { kind: 'security', icon: IconShieldLock, titleKey: 'landing.featureSecurity', descKey: 'landing.featureSecurityDesc' }
];
const preparePlans = catalog => normalizeLandingPlans(catalog).map(plan => {
  // Catalog descriptions may contain full HTML documents; keep only safe text markup.
  const description = DOMPurify.sanitize(plan.content || '', {
    ALLOWED_TAGS: ['p', 'ul', 'ol', 'li', 'strong', 'b', 'em', 'br'],
    ALLOWED_ATTR: []
  });
  const intro = new DOMParser().parseFromString(description, 'text/html').querySelector('p')?.textContent || '';
  return { ...plan, description, intro };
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
const indicatorsHidden = window.matchMedia('(max-width: 900px)');

const goToSection = (index) => {
  if (index < 0 || index >= sectionLabels.value.length || isTransitioning.value) return;
  const section = landingPageRef.value?.querySelectorAll('.fullpage-section')[index];
  section?.scrollIntoView({ block: 'start', behavior: reducedMotion.matches ? 'instant' : 'smooth' });
};
const updateCurrentSection = () => {
  const sections = landingPageRef.value?.querySelectorAll('.fullpage-section');
  if (!sections) return;
  const viewportMiddle = window.innerHeight / 2;
  let active = 0;
  sections.forEach((section, index) => {
    if (section.getBoundingClientRect().top <= viewportMiddle) active = index;
  });
  currentSection.value = active;
};
const stopIndicatorTracking = () => {
  window.removeEventListener('scroll', updateCurrentSection);
  window.removeEventListener('resize', updateCurrentSection);
};
const syncIndicatorTracking = () => {
  // The mobile layout has no visible section indicators to update.
  if (indicatorsHidden.matches) return stopIndicatorTracking();
  window.addEventListener('scroll', updateCurrentSection, { passive: true });
  window.addEventListener('resize', updateCurrentSection, { passive: true });
  updateCurrentSection();
};
const navigateToLogin = () => {
  if (isTransitioning.value) return;
  isTransitioning.value = true;
  transitionTimer = setTimeout(async () => {
    try { await router.push('/login'); }
    finally { if (!disposed) isTransitioning.value = false; }
  }, reducedMotion.matches ? 0 : 250);
};

onMounted(() => {
  document.documentElement.style.setProperty('--landing-background', themeColor.content);
  document.head.prepend(themeColor);
  document.documentElement.classList.add('landing-viewport');
  loadPlans();
  indicatorsHidden.addEventListener('change', syncIndicatorTracking);
  syncIndicatorTracking();
  entranceFrame = requestAnimationFrame(() => { isLoaded.value = true; });
});
onUnmounted(() => {
  disposed = true;
  plansController.abort();
  indicatorsHidden.removeEventListener('change', syncIndicatorTracking);
  stopIndicatorTracking();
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
@media (min-width: 901px) and (hover: hover) and (pointer: fine) {
  html.landing-viewport { scroll-snap-type: y proximity; }
}
</style>

<style lang="scss" scoped>
.landing-page {
  color-scheme: dark;
  --ink: #f6f8ff;
  --muted: #b0c1df;
  --accent: #86eaf6;
  --sky-stars: #c5edff;
  --line: #bfd2ff2b;
  --glass: linear-gradient(165deg, #e1eeff12, #c1d6ff04);
  --button-text: #0a1b36;
  --button: linear-gradient(112deg, #f6fdff, #b9eaff);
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
.brand-mark, .landing-tools, .hero-actions, .hero-highlights, .hero-highlights span {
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
  :deep(.language-btn) {
    background: var(--glass);
    border: 1px solid var(--line);
    color: var(--ink);
    box-shadow: none;
  }
  // The landing page stays dark even when the account theme is light.
  :deep(.language-dropdown) {
    min-width: 174px;
    max-height: calc(100svh - 96px - env(safe-area-inset-top) - env(safe-area-inset-bottom));
    overflow-y: auto;
    background: #101b32;
    border-color: var(--line);
    box-shadow: 0 12px 36px #02061766;
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }
  :deep(.language-item) {
    min-height: 44px;
    font-size: 16px;
    line-height: 1.4;
    font-weight: 500;
    color: var(--ink);
    transition: background-color .15s ease;
  }
  :deep(.language-item:hover) { background: #21324f; }
  :deep(.language-item.active) {
    background: #163b50;
    color: #a4f4ff;
    font-weight: 600;
  }
  :deep(.language-item.active::after) {
    content: '';
    margin-inline-start: auto;
    width: 6px;
    height: 11px;
    border: solid currentColor;
    border-width: 0 2px 2px 0;
    transform: translateY(-1px) rotate(45deg);
  }
}
.fullpage-section {
  position: relative;
  min-height: 100vh;
  min-height: 100svh;
  scroll-snap-align: start;
  display: grid;
  align-items: center;
  padding: calc(88px + env(safe-area-inset-top)) max(7vw, env(safe-area-inset-right)) calc(78px + env(safe-area-inset-bottom)) max(7vw, env(safe-area-inset-left));
}
.hero-container, .intro-container, .plans-container { width: 100%; min-width: 0; margin-inline: auto; max-width: 1240px; }
.hero-container {
  display: grid;
  grid-template-columns: 45% 55%;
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
  left: 47%;
  top: 18%;
  width: clamp(74vw, 91svh, 90vw);
  transform-origin: 26% 6%;
}
.hero-content { grid-area: 1 / 1; min-width: 0; position: relative; }
.site-title {
  margin: 0;
  font-size: clamp(64px, 7.6vw, 118px);
  font-weight: 650;
  line-height: 1;
  letter-spacing: -.035em;
  overflow-wrap: anywhere;
  text-wrap: balance;
}
.title-text {
  // Paint one gradient across all lines so a line break cannot clip the last glyph.
  display: block;
  padding-inline-end: .12em;
  margin-inline-end: -.12em;
  background: linear-gradient(140deg, #fff 24%, #acdcff 86%);
  background-clip: text;
  -webkit-background-clip: text;
  color: transparent;
}
.landing-text {
  font-size: clamp(17px, 1.55vw, 22px);
  max-width: 24em;
  line-height: 1.6;
  color: var(--muted);
  margin: 24px 0 32px;
  text-wrap: balance;
}
.hero-actions, .hero-highlights { flex-wrap: wrap; }
.landing-page :is(.primary-btn,.secondary-btn,.enter-btn,.plan-btn) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  min-height: 52px;
  border: 1px solid var(--line);
  border-radius: 100px;
  padding: 12px 24px;
  font-size: 15px;
  font-weight: 600;
  background: var(--glass);
  box-shadow: inset 0 1px #ffffff12;
  transition: border-color .2s, scale .18s, box-shadow .2s;
  svg { flex: none; }
  &:active:enabled { scale: .97; }
}
.landing-page .enter-btn { min-height: 40px; padding: 8px 18px; font-size: 13px; gap: 10px; }
.landing-page :is(.primary-btn, .plan-btn:enabled) {
  background: var(--button);
  color: var(--button-text);
  border-color: transparent;
  box-shadow: inset 0 1px white, 0 5px 30px #76ccff20;
}
.hero-highlights {
  gap: 12px 22px;
  margin-top: 36px;
  color: var(--muted);
  font-size: 13px;
  span { gap: 6px; }
  svg { color: var(--accent); }
}
.landing-page .next-section {
  position: absolute;
  bottom: calc(14px + env(safe-area-inset-bottom));
  justify-self: center;
  display: grid;
  justify-items: center;
  gap: 4px;
  padding: 8px 20px;
  color: var(--muted);
  font-size: 12px;
  letter-spacing: .05em;
}
.intro-container, .plans-container { max-width: 1120px; }
.section-intro {
  background: radial-gradient(ellipse at 25% 54%, #17376a55, transparent 64%);
}
.intro-title {
  font-size: clamp(32px, 3.5vw, 52px);
  font-weight: 600;
  letter-spacing: -.035em;
  line-height: 1.2;
  text-wrap: balance;
}
.intro-subtitle { color: var(--muted); max-width: 620px; margin: 14px 0 36px; line-height: 1.7; text-wrap: pretty; }
.features-grid, .plans-grid {
  display: grid;
  gap: 18px;
}
.features-grid { grid-template-columns: 1.1fr 1fr; }
.plans-grid { grid-template-columns: repeat(auto-fit,minmax(min(100%,280px),1fr)); }
.plan-controls { display: none; }
.feature-card, .landing-plan-card {
  min-width: 0;
  position: relative;
  padding: clamp(22px, 2.5vw, 34px);
  border-radius: 26px;
  border: 1px solid #bfd2ff21;
  background: var(--glass);
  box-shadow: inset 0 1px #ffffff0d;
  transition: border-color .25s;
  overflow-wrap: anywhere;
}
.feature-card {
  overflow: hidden;
  min-height: 186px;
  display: flex;
  align-items: center;
}
.feature-art {
  position: absolute;
  width: 44%;
  right: -2%;
  pointer-events: none;
  transition: transform .55s ease;
}
.feature-copy { position: relative; width: 62%; }
.feature-global {
  grid-area: 1 / 1 / 3 / 2;
  align-items: start;
  padding-bottom: calc(46% + 18px);
  background: radial-gradient(ellipse at 50% 95%, #2661a5aa, transparent 69%), var(--glass);
  .feature-art { bottom: -1px; width: 100%; right: 0; }
  .feature-copy { width: 100%; max-width: 26em; }
}
.feature-security { background: radial-gradient(circle at 80% 50%, #6863ed26, transparent 45%),var(--glass); }
.feature-title, .plan-name { font-size: clamp(21px, 1.7vw, 26px); font-weight: 600; letter-spacing: -.02em; }
.feature-desc, .plan-intro, .plan-details { color: var(--muted); font-size: 14px; line-height: 1.75; margin-top: 10px; }
.plans-state { margin: 20px auto; max-width: 500px; color: var(--muted); }
.plans-state .plan-btn { margin-top: 12px; }
.landing-plan-card {
  --tint: #9adfff;
  display: flex;
  flex-direction: column;
  background: radial-gradient(ellipse 85% 55% at 100% 0, color-mix(in srgb, var(--tint) 12%, transparent), transparent),var(--glass);
  &:nth-child(3n+2) { --tint: #c0afff; }
  &:nth-child(3n) { --tint: #83f4d4; }
}
.plan-name { display: flex; align-items: center; gap: 14px; font-size: 19px; line-height: 1.35; }
.plan-mark {
  position: relative;
  flex: none;
  width: 29px;
  height: 32px;
  color: var(--tint);
  i {
    position: absolute;
    inset: 0 4px auto;
    height: 21px;
    transform: scaleY(.55) rotate(45deg);
    background: currentColor;
    border-radius: 4px;
    &:nth-child(2) { top: 6px; opacity: .56; }
    &:last-child { top: 12px; opacity: .27; }
  }
}
.plans-grid .landing-plan-card:only-child { max-width: 420px; width: 100%; justify-self: center; }
.plan-price { display: flex; gap: 5px; align-items: baseline; flex-wrap: wrap; margin: 28px 0 6px; }
.amount { font-size: clamp(40px, 4vw, 54px); font-weight: 600; letter-spacing: -.045em; line-height: 1; }
.currency { font-size: 20px; }
.period { color: var(--muted); font-size: 14px; }
.plan-features-list {
  padding-top: 18px;
  margin-top: 22px;
  border-top: 1px solid var(--line);
  margin-bottom: auto;
  li { display: flex; gap: 9px; align-items: center; margin-bottom: 12px; font-size: 14px; }
}
.check-icon { color: var(--tint); flex: none; }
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
.landing-plan-card .plan-btn { margin-top: 14px; width: 100%; min-height: 46px; }
.plan-btn:disabled { opacity: .6; cursor: not-allowed; }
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
  &::after { content: ''; width: 5px; height: 5px; background: var(--muted); border-radius: 4px; opacity: .5; transition: height .2s; }
  &.active::after { height: 22px; background: var(--accent); opacity: 1; }
}
.page-transition-mask { position: fixed; inset: 0; z-index: 100; background: var(--landing-background); pointer-events: none; opacity: 0; transition: opacity .25s; &.active { opacity: 1; pointer-events: auto; } }
@media (hover: hover) {
  .feature-card:hover .feature-art { transform: scale(1.045); }
  .feature-card:hover, .landing-plan-card:hover, .landing-page :is(.enter-btn,.secondary-btn):hover { border-color: var(--accent); }
  .landing-page :is(.primary-btn,.plan-btn):hover:enabled { scale: 1.018; box-shadow: 0 6px 32px #76ccff38; }
}
@media (max-width: 900px) {
  .landing-header { top: calc(15px + env(safe-area-inset-top)); left: max(20px, env(safe-area-inset-left)); right: max(20px, env(safe-area-inset-right)); }
  .brand-mark { font-size: 15px; gap: 8px; img { width: 26px; height: 26px; } }
  .landing-tools { gap: 8px; }
  .section-links, .landing-page .enter-btn, .page-indicators { display: none; }
  .fullpage-section { padding-inline: max(24px,env(safe-area-inset-left)) max(24px,env(safe-area-inset-right)); }
  .section-hero { padding-top: calc(72px + env(safe-area-inset-top)); }
  .hero-container { display: flex; flex-direction: column; text-align: center; }
  .hero-art {
    position: relative;
    width: 100vw;
    height: min(102vw, 43svh);
    mask-image: none;
    // Fade into the solid background without masking the animated SVG.
    &::after {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(to bottom, var(--landing-background), transparent 20%, transparent 63%, var(--landing-background));
    }
  }
  .hero-earth {
    width: min(145vw, 85svh);
    left: 50%;
    translate: -50% 0;
    top: 15%;
  }
  .hero-content { margin-top: 4px; }
  .site-title { font-size: clamp(32px, 10vw, 64px); }
  .landing-text { margin: 14px auto 22px; font-size: 16px; line-height: 1.5; }
  .hero-actions, .hero-highlights { justify-content: center; }
  .landing-page :is(.primary-btn,.secondary-btn) { font-size: 14px; padding: 10px 18px; gap: 8px; min-height: 48px; }
  .hero-highlights { margin-top: 20px; gap: 6px 14px; font-size: 12px; }
  .section-intro, .section-map, .section-plans { padding-block: calc(52px + env(safe-area-inset-top)) calc(52px + env(safe-area-inset-bottom)); }
  .intro-subtitle { font-size: 14px; margin: 12px 0 24px; }
  .features-grid { grid-template-columns: minmax(0,1fr); gap: 12px; }
  .feature-card { min-height: 138px; padding: 20px; border-radius: 21px; }
  .feature-global {
    grid-area: 1 / 1;
    padding-bottom: min(calc(46% + 18px), 230px);
    .feature-art { width: min(100%, 460px); right: 50%; translate: 50% 0; }
  }
  .feature-title { font-size: 19px; }
  .feature-desc { margin-top: 6px; font-size: 13px; line-height: 1.65; }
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
  .plans-grid { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; gap: 12px; padding: 2px 0 14px; }
  .landing-plan-card { flex: 0 0 min(91%,360px); scroll-snap-align: center; }
  .landing-plan-card:only-child { margin: auto; flex-basis: min(100%,420px); }
}
@media (max-width: 360px) {
  .hero-actions { gap: 8px; }
  .landing-page :is(.primary-btn,.secondary-btn) { padding-inline: 11px; gap: 6px; }
  .hero-art { height: min(94vw, 38svh); }
}
@media (prefers-reduced-motion: no-preference) {
  .is-loaded .hero-earth { animation: earth-approach 4s cubic-bezier(.16,.7,.23,1) both; }
  @keyframes earth-approach { from { transform: scale(.84); } }
  .is-loaded .hero-content { animation: hero-in .65s ease-out both; }
  @keyframes hero-in { from { opacity: 0; transform: translateY(12px); } }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { transition: none !important; }
}
</style>
