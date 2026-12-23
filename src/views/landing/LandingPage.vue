<template>
  <div class="landing-page dark-theme" :class="{ 'is-loaded': isLoaded }" ref="landingPageRef">
    
    <header class="landing-header">
      <div class="brand-mark">
        <img v-if="siteConfig.showLogo" src="/images/logo.png" alt="" width="32" height="32"/>
        <span>{{ siteConfig.siteName }}</span>
      </div>
      <div class="landing-tools">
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
              <button class="secondary-btn" @click="goToSection(2)">{{ $t('landing.viewPlans') }}<IconChevronDown :size="17" /></button>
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
            <div class="feature-card" v-for="(feature, index) in features" :key="feature.titleKey">
              <span class="feature-number" aria-hidden="true">0{{ index + 1 }}</span>
              <div class="feature-icon-wrapper">
                <component :is="feature.icon" :size="28" :stroke-width="1.5" />
              </div>
              <h3 class="feature-title">{{ $t(feature.titleKey) }}</h3>
              <p class="feature-desc">{{ $t(feature.descKey) }}</p>
            </div>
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
            <button class="plan-btn" @click="loadPlans">{{ $t('common.retry') }}</button>
          </div>
          <div v-if="!plansLoading && !plans.length && !plansError" class="plans-state" role="status">{{ $t('shop.no_plans_found') }}</div>
          <div v-if="plans.length" class="plans-grid">
            <div class="landing-plan-card" v-for="plan in plans" :key="plan.id">
              <h3 class="plan-name">{{ plan.name }}</h3>
              <div class="plan-price">
                <span class="currency">¥</span>
                <span class="amount">{{ plan.price }}</span>
                <span class="period">{{ $t(`shop.plan.periods.${plan.period}`) }}</span>
              </div>
              <p v-if="plan.intro" class="plan-intro">{{ plan.intro }}</p>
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
              <details v-if="plan.description" class="plan-details">
                <summary>{{ $t('common.viewDetails') }}</summary>
                <div class="plan-description" v-html="plan.description"></div>
              </details>
              <button class="plan-btn" :disabled="plan.soldOut" @click="navigateToLogin">
                {{ $t(plan.soldOut ? 'shop.plan.sold_out_btn' : 'landing.buyNow') }}
              </button>
            </div>
          </div>
          

        </div>
      </section>

    </div>
    
    <!-- 分页指示器 -->
    <nav class="page-indicators" :aria-label="$t('landing.mainText')">
      <button v-for="(label, index) in sectionLabels" :key="label" class="indicator-dot" :class="{ active: currentSection === index }" :aria-label="$t(label)" :aria-current="currentSection === index ? 'step' : undefined" @click="goToSection(index)"></button>
    </nav>

    <!-- 页面过渡遮罩 -->
    <div class="page-transition-mask" :class="{ 'active': isTransitioning }"></div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import DOMPurify from 'dompurify';
import { fetchGuestPlans } from '@/api/guest';
import { normalizeLandingPlans } from './composables/landingPlans';
import plansSnapshot from './composables/landingPlansSnapshot.json';
import { SITE_CONFIG } from '@/utils/baseConfig';
import OrbitalScene from './OrbitalScene.vue';
import LanguageSelector from '@/components/common/LanguageSelector.vue';
import { IconChevronDown, IconArrowRight, IconBolt, IconWorld, IconShieldLock, IconCheck } from '@tabler/icons-vue';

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
const sectionLabels = ['landing.mainText', 'landing.introTitle', 'landing.plansTitle'];
const totalSections = sectionLabels.length;
const features = [
  { icon: IconBolt, titleKey: 'landing.featureSpeed', descKey: 'landing.featureSpeedDesc' },
  { icon: IconWorld, titleKey: 'landing.featureGlobal', descKey: 'landing.featureGlobalDesc' },
  { icon: IconShieldLock, titleKey: 'landing.featureSecurity', descKey: 'landing.featureSecurityDesc' }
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
const plansLoading = ref(true);
const plansError = ref(false);
const plansAbortController = new AbortController();
const loadPlans = async () => {
  if (plansAbortController.signal.aborted || (plansLoading.value && plansRequestStarted)) return;
  plansRequestStarted = true;
  plansLoading.value = true;
  plansError.value = false;
  try {
    const response = await fetchGuestPlans(plansAbortController.signal);
    const catalog = preparePlans(response.data);
    if (!disposed) plans.value = catalog;
  } catch {
    if (!disposed) plansError.value = true;
  } finally {
    if (!disposed) plansLoading.value = false;
  }
};
let plansRequestStarted = false;
let disposed = false;
let scrollFrame;
let transitionTimer;
let entranceFrame;

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const indicatorsHidden = window.matchMedia('(max-width: 900px)');

const goToSection = (index) => {
  if (index < 0 || index >= totalSections || isTransitioning.value) return;
  const section = landingPageRef.value?.querySelectorAll('.fullpage-section')[index];
  section?.scrollIntoView({ block: 'start', behavior: reducedMotion.matches ? 'instant' : 'smooth' });
};
const updateCurrentSection = () => {
  scrollFrame = null;
  const sections = landingPageRef.value?.querySelectorAll('.fullpage-section');
  if (!sections) return;
  const viewportMiddle = window.innerHeight / 2;
  let active = 0;
  sections.forEach((section, index) => {
    if (section.getBoundingClientRect().top <= viewportMiddle) active = index;
  });
  currentSection.value = active;
};
const handleScroll = () => {
  if (scrollFrame == null) scrollFrame = requestAnimationFrame(updateCurrentSection);
};
const stopIndicatorTracking = () => {
  window.removeEventListener('scroll', handleScroll);
  window.removeEventListener('resize', handleScroll);
  if (scrollFrame != null) cancelAnimationFrame(scrollFrame);
  scrollFrame = null;
};
const syncIndicatorTracking = () => {
  // The mobile layout has no visible section indicators to update.
  if (indicatorsHidden.matches) return stopIndicatorTracking();
  window.addEventListener('scroll', handleScroll, { passive: true });
  window.addEventListener('resize', handleScroll, { passive: true });
  handleScroll();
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
  plansAbortController.abort();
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
  --panel: #101b35;
  --wash: #182949;
  --button-text: #0a1b36;
  --button: linear-gradient(110deg, #95ffef, #99dcff 55%, #cbbfff);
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
.landing-tools {
  flex: none;
  :deep(.language-btn) {
    background: var(--panel);
    border: 1px solid var(--line);
    color: var(--ink);
    box-shadow: none;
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
  font-weight: 760;
  line-height: 1;
  letter-spacing: -.04em;
  overflow-wrap: anywhere;
  text-wrap: balance;
}
.title-text {
  // Paint one gradient across all lines so a line break cannot clip the last glyph.
  display: block;
  padding-inline-end: .12em;
  margin-inline-end: -.12em;
  background: linear-gradient(145deg, var(--ink) 25%, var(--accent));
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
  transition: background-color .2s, border-color .2s, scale .18s;
  svg { flex: none; }
  &:active:enabled { scale: .97; }
}
.landing-page .enter-btn { min-height: 40px; padding: 8px 18px; font-size: 13px; gap: 10px; }
.landing-page :is(.primary-btn, .plan-btn:enabled) {
  background: var(--button);
  color: var(--button-text);
  border-color: transparent;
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
.intro-container, .plans-container { max-width: 1120px; text-align: center; }
.intro-title {
  font-size: clamp(32px, 4vw, 56px);
  letter-spacing: -.04em;
  line-height: 1.18;
  text-wrap: balance;
  &::before {
    content: '';
    display: block;
    width: 54px;
    height: 3px;
    margin: 0 auto 24px;
    background: var(--button);
    border-radius: 4px;
  }
}
.intro-subtitle { color: var(--muted); max-width: 620px; margin: 18px auto 40px; line-height: 1.75; text-wrap: balance; }
.features-grid, .plans-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit,minmax(min(100%,280px),1fr));
  gap: 20px;
  text-align: start;
}
.feature-card, .landing-plan-card {
  min-width: 0;
  position: relative;
  padding: clamp(22px, 2.5vw, 34px);
  border-radius: 24px;
  border: 1px solid var(--line);
  background: radial-gradient(ellipse at 0 0, var(--wash), transparent 76%), var(--panel);
  transition: border-color .2s;
  overflow-wrap: anywhere;
}
.feature-card:nth-child(2) { background: radial-gradient(ellipse at 0 0,#9283ff22,transparent 75%),var(--panel); }
.feature-card:nth-child(3) { background: radial-gradient(ellipse at 0 0,#23ceb91a,transparent 75%),var(--panel); }
.feature-number { position: absolute; top: 28px; right: 28px; font: 12px monospace; color: var(--muted); letter-spacing: .1em; }
.feature-icon-wrapper {
  display: grid;
  place-items: center;
  width: 58px;
  height: 58px;
  border: 1px solid var(--line);
  border-radius: 50%;
  color: var(--accent);
  margin-bottom: 40px;
}
.feature-title, .plan-name { font-size: 21px; letter-spacing: -.025em; }
.feature-desc, .plan-intro, .plan-details { color: var(--muted); font-size: 14px; line-height: 1.8; margin-top: 10px; }
.plans-state { margin: 20px auto; max-width: 500px; color: var(--muted); }
.plans-state .plan-btn { margin-top: 12px; }
.landing-plan-card { display: flex; flex-direction: column; }
.plans-grid .landing-plan-card:only-child { max-width: 420px; width: 100%; justify-self: center; }
.plan-price { display: flex; gap: 5px; align-items: baseline; flex-wrap: wrap; margin: 20px 0 8px; }
.amount { font-size: clamp(40px, 4vw, 54px); font-weight: 700; letter-spacing: -.055em; line-height: 1; }
.currency { font-size: 20px; }
.period { color: var(--muted); font-size: 14px; }
.plan-features-list {
  padding-top: 18px;
  margin-top: 22px;
  border-top: 1px solid var(--line);
  flex: 1;
  li { display: flex; gap: 9px; align-items: center; margin-bottom: 12px; font-size: 14px; }
}
.check-icon { color: var(--accent); flex: none; }
.plan-details summary { cursor: pointer; }
.plan-description { margin-top: 10px; }
.landing-plan-card .plan-btn { margin-top: 24px; width: 100%; min-height: 46px; }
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
  .feature-card:hover, .landing-plan-card:hover, .landing-page :is(.enter-btn,.secondary-btn):hover { border-color: var(--accent); }
  .landing-page :is(.primary-btn,.plan-btn):hover:enabled { scale: 1.035; }
}
@media (max-width: 900px) {
  .landing-header { top: calc(15px + env(safe-area-inset-top)); left: max(20px, env(safe-area-inset-left)); right: max(20px, env(safe-area-inset-right)); }
  .brand-mark { font-size: 15px; gap: 8px; img { width: 26px; height: 26px; } }
  .landing-tools { gap: 8px; }
  .landing-page .enter-btn { display: none; }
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
  .intro-subtitle { font-size: 14px; margin-bottom: 24px; }
  .features-grid { grid-template-columns: minmax(0,1fr); gap: 12px; }
  .feature-card { display: grid; grid-template-columns: 40px 1fr; gap: 6px 14px; padding: 20px; }
  .feature-number, .page-indicators { display: none; }
  .feature-icon-wrapper { grid-row: 1 / 3; width: 40px; height: 40px; margin: 0; }
  .feature-title { font-size: 16px; }
  .feature-desc { margin: 0; font-size: 13px; line-height: 1.65; }
  .plans-grid { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; gap: 12px; padding: 4px; }
  .landing-plan-card { flex: 0 0 min(91%,360px); scroll-snap-align: center; }
  .landing-plan-card:only-child { margin: auto; flex-basis: min(100%,420px); }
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
