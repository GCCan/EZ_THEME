<template>
  <div class="landing-page" :class="{ 'dark-theme': isDarkTheme, 'is-loaded': isLoaded }" ref="landingPageRef">
    
    <div ref="vantaRef" class="vanta-background" aria-hidden="true"></div>
    <div class="background-overlay" :class="{ 'is-dimmed': currentSection > 0 }" aria-hidden="true"></div>
    <div class="brand-mark" aria-hidden="true">{{ siteConfig.siteName }}<span class="brand-dot"></span></div>

    <!-- 顶部工具栏 -->
    <div class="top-toolbar">
      <button class="enter-btn"
              @click="navigateToLogin">
        <span class="pulse-dot"></span>
        <span class="enter-btn-text">{{ $t('landing.enterPanel') }}</span>
      </button>
      <ThemeToggle />
      <LanguageSelector />
    </div>
    
    <!-- 全屏分页滚动容器 -->
    <div class="sections-wrapper">
      
      <!-- 第一屏：Hero -->
      <section class="fullpage-section section-hero">
        <div class="hero-container">
          <div class="hero-content">
            <img v-if="siteConfig.showLogo" src="/images/logo.png" :alt="siteConfig.siteName" width="64" height="64" decoding="async" class="hero-logo" />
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
      </section>

      <!-- 第二屏：介绍页 -->
      <section class="fullpage-section section-intro">
        <div class="intro-container">
          <h2 class="intro-title">{{ $t('landing.introTitle') }}</h2>
          <p class="intro-subtitle">{{ $t('landing.introSubtitle') }}</p>
          
          <div class="features-grid">
            <div class="feature-card" v-for="feature in features" :key="feature.titleKey">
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

    <!-- 底部箭头 -->
    <button class="scroll-arrow-container" @click="handleArrowClick">
      <div class="scroll-arrow">
        <IconChevronDown :size="32" :stroke-width="1.5" />
      </div>
      <div class="scroll-text">{{ currentSection < totalSections - 1 ? $t('landing.scrollMore') : $t('landing.enterPanel') }}</div>
    </button>

    <!-- 页面过渡遮罩 -->
    <div class="page-transition-mask" :class="{ 'active': isTransitioning }"></div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import DOMPurify from 'dompurify';
import { fetchGuestPlans } from '@/api/guest';
import { normalizeLandingPlans } from './composables/landingPlans';
import plansSnapshot from './composables/landingPlansSnapshot.json';
import { SITE_CONFIG } from '@/utils/baseConfig';
import { useLandingHalo } from './composables/useLandingHalo';
import ThemeToggle from '@/components/common/ThemeToggle.vue';
import LanguageSelector from '@/components/common/LanguageSelector.vue';
import { IconChevronDown, IconArrowRight, IconBolt, IconWorld, IconShieldLock, IconCheck } from '@tabler/icons-vue';

const router = useRouter();
const isDarkTheme = ref(document.body.classList.contains('dark-theme'));
// Only the landing route owns the document scroll and browser tint.
const themeColor = document.createElement('meta');
themeColor.name = 'theme-color';
const syncLandingTheme = () => {
  isDarkTheme.value = document.body.classList.contains('dark-theme');
  themeColor.content = isDarkTheme.value ? '#090e13' : '#f5f8f6';
  document.documentElement.style.setProperty('--landing-background', themeColor.content);
};
const themeObserver = new MutationObserver(syncLandingTheme);
const siteConfig = SITE_CONFIG;
const landingPageRef = ref(null);
const vantaRef = ref(null);
const isLoaded = ref(false);
const currentSection = ref(0);
const isTransitioning = ref(false);
const sectionLabels = ['landing.mainText', 'landing.introTitle', 'landing.plansTitle'];
const totalSections = sectionLabels.length;
useLandingHalo(vantaRef, isDarkTheme, computed(() => currentSection.value === 0));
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
const navigateToLogin = () => {
  if (isTransitioning.value) return;
  isTransitioning.value = true;
  transitionTimer = setTimeout(async () => {
    try { await router.push('/login'); }
    finally { if (!disposed) isTransitioning.value = false; }
  }, reducedMotion.matches ? 0 : 250);
};
const handleArrowClick = () => currentSection.value < totalSections - 1 ? goToSection(currentSection.value + 1) : navigateToLogin();
onMounted(() => {
  syncLandingTheme();
  document.head.prepend(themeColor);
  document.documentElement.classList.add('landing-viewport');
  loadPlans();
  window.addEventListener('scroll', handleScroll, { passive: true });
  window.addEventListener('resize', handleScroll, { passive: true });
  updateCurrentSection();
  entranceFrame = requestAnimationFrame(() => { isLoaded.value = true; });
  themeObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
});
onUnmounted(() => {
  disposed = true;
  plansAbortController.abort();
  window.removeEventListener('resize', handleScroll);
  if (scrollFrame != null) cancelAnimationFrame(scrollFrame);
  themeObserver.disconnect();
  window.removeEventListener('scroll', handleScroll);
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
  scroll-snap-type: y mandatory;
  scroll-behavior: auto;
}
</style>

<style lang="scss" scoped>
.landing-page {
  --landing-ink: #182c31;
  --landing-muted: #566c70;
  --landing-surface: rgba(255, 255, 255, .82);
  --landing-border: rgba(32, 75, 73, .13);
  position: relative;
  width: 100%;
  overflow-x: clip;
  color: var(--landing-ink);
  background: var(--landing-background, #f5f8f6);
  isolation: isolate;
  &.dark-theme {
    --landing-ink: #edf5f2;
    --landing-muted: #a1b5af;
    --landing-surface: rgba(17, 28, 33, .88);
    --landing-border: rgba(214, 241, 229, .14);
    background: var(--landing-background, #090e13);
  }
  *, *::before, *::after { box-sizing: border-box; }
  button { font: inherit; cursor: pointer; }
  button:focus-visible { outline: 3px solid var(--theme-color); outline-offset: 5px; }
}
// Keep the backdrop large enough while the browser toolbars animate.
.vanta-background, .background-overlay {
  position: fixed;
  inset: 0;
  min-height: 100lvh;
  pointer-events: none;
}
.vanta-background {
  z-index: -3;
  background: radial-gradient(ellipse at 50% 42%, rgba(var(--theme-color-rgb), .17), transparent 60%);
}
.landing-page:not(.dark-theme) .vanta-background {
  background-color: #f5f8f6;
}
.landing-page:not(.dark-theme) .vanta-background :deep(canvas) {
  // Invert only the black-backed canvas, then blend its white field into the
  // light page color. The page background keeps its original color.
  filter: invert(1) hue-rotate(180deg);
  mix-blend-mode: multiply;
  opacity: .45;
}
.background-overlay {
  z-index: -2;
  background: radial-gradient(ellipse at center, transparent 10%, rgba(245, 248, 246, .75) 85%);
  transition: background .6s ease;
  &.is-dimmed { background: rgba(245, 248, 246, .7); }
}
.dark-theme .background-overlay {
  background: radial-gradient(ellipse at center, rgba(9, 14, 19, .08), rgba(9, 14, 19, .8));
  &.is-dimmed { background: rgba(9, 14, 19, .86); }
}
.brand-mark { position: fixed; top: calc(30px + env(safe-area-inset-top)); left: max(40px, env(safe-area-inset-left)); z-index: 20; font-size: 14px; font-weight: 750; letter-spacing: -.3px; display: flex; align-items: center; gap: 10px; }
.brand-dot, .pulse-dot { width: 6px; height: 6px; background: var(--theme-color); border-radius: 50%; flex-shrink: 0; }
.top-toolbar { position: fixed; top: calc(20px + env(safe-area-inset-top)); right: max(32px, env(safe-area-inset-right)); z-index: 30; display: flex; align-items: center; gap: 8px; }
.enter-btn { display: inline-flex; align-items: center; gap: 8px; padding: 10px 18px; min-height: 40px; border: 1px solid var(--landing-border); border-radius: 999px; color: var(--landing-ink); background: var(--landing-surface); font-size: 13px !important; }
.top-toolbar :deep(.theme-toggle), .top-toolbar :deep(.language-btn) { color: var(--landing-ink); background: var(--landing-surface); border: 1px solid var(--landing-border); box-shadow: none; }
.sections-wrapper { width: 100%; }
.fullpage-section { width: 100%; min-height: 100vh; min-height: 100dvh; scroll-snap-align: start; scroll-snap-stop: always; padding: calc(100px + env(safe-area-inset-top)) max(64px, env(safe-area-inset-right)) calc(90px + env(safe-area-inset-bottom)) max(64px, env(safe-area-inset-left)); display: flex; align-items: safe center; justify-content: center; }
.hero-container, .intro-container, .plans-container { width: 100%; margin: auto; text-align: center; }
.intro-container { max-width: 1080px; }
.plans-container { max-width: 1120px; }
.hero-content { display: flex; flex-direction: column; align-items: center; opacity: 0; transform: translateY(16px); transition: opacity .6s ease, transform .6s ease; }
.is-loaded .hero-content { opacity: 1; transform: none; }
.hero-logo { width: 64px; height: 64px; object-fit: contain; border-radius: 18px; margin-bottom: 28px; box-shadow: 0 8px 28px rgba(0, 0, 0, .1); }
.site-title { margin: 0 0 20px; max-width: 100%; font-size: clamp(38px, 6.2vw, 88px); font-weight: 750; line-height: 1.08; letter-spacing: -.055em; overflow-wrap: anywhere; text-wrap: balance; }
.landing-text { color: var(--landing-muted); font-size: clamp(15px, 1.4vw, 19px); line-height: 1.8; letter-spacing: .08em; margin: 0; max-width: 600px; text-wrap: balance; }
.hero-actions { display: flex; justify-content: center; flex-wrap: wrap; gap: 12px; margin-top: 36px; }
.primary-btn, .secondary-btn { min-height: 50px; display: inline-flex; align-items: center; justify-content: center; gap: 20px; padding: 13px 25px; border-radius: 12px; font-weight: 650 !important; font-size: 14px !important; transition: transform .2s, box-shadow .2s; }
.primary-btn { border: 1px solid transparent; color: #fff; background: color-mix(in srgb, var(--theme-color), #102e28 28%); box-shadow: 0 6px 22px rgba(var(--theme-color-rgb), .2); }
.secondary-btn { border: 1px solid var(--landing-border); color: var(--landing-ink); background: var(--landing-surface); }
.hero-highlights { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px 24px; margin-top: 30px; color: var(--landing-muted); font-size: 12px; }
.hero-highlights span { display: inline-flex; align-items: center; gap: 7px; }
.intro-title { color: var(--landing-ink); font-size: clamp(25px, 3.2vw, 42px); line-height: 1.25; letter-spacing: -.04em; margin: 0 0 14px; font-weight: 700; text-wrap: balance; }
.intro-subtitle { color: var(--landing-muted); max-width: 640px; margin: 0 auto 40px; font-size: 15px; line-height: 1.8; text-wrap: balance; }
.features-grid, .plans-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; text-align: left; }
.feature-card, .landing-plan-card { background: var(--landing-surface); border: 1px solid var(--landing-border); border-radius: 20px; padding: 30px; backdrop-filter: blur(12px); transition: border-color .2s, box-shadow .2s; }
.feature-icon-wrapper { display: inline-flex; align-items: center; justify-content: center; width: 48px; height: 48px; border-radius: 14px; color: color-mix(in srgb, var(--theme-color), var(--landing-ink) 30%); background: rgba(var(--theme-color-rgb), .1); margin-bottom: 28px; }
.feature-title { color: var(--landing-ink); font-size: 18px; margin: 0 0 12px; }
.feature-desc { color: var(--landing-muted); font-size: 14px; line-height: 1.9; margin: 0; }
.plans-grid { padding-top: 12px; }
.plans-state { padding: 40px 20px; color: var(--landing-muted); }
.plans-state .plan-btn { width: auto; padding: 10px 24px; margin-top: 16px; }
.plan-intro { color: var(--landing-muted); font-size: 13px; line-height: 1.7; margin: 0 0 20px; overflow-wrap: anywhere; }
.plan-details { color: var(--landing-muted); font-size: 13px; line-height: 1.7; margin-bottom: 24px; }
.plan-details summary { cursor: pointer; }
.plan-details summary:focus-visible { outline: 2px solid var(--theme-color); outline-offset: 4px; }
.plan-description { margin-top: 12px; overflow-wrap: anywhere; }
.plan-description :deep(li) { margin-bottom: 8px; }
.plan-btn:disabled { cursor: not-allowed; opacity: .5; }
.landing-plan-card { position: relative; display: flex; flex-direction: column; padding: 32px 28px; }
.plan-name { overflow-wrap: anywhere; margin: 0 0 24px; font-size: 17px; font-weight: 600; }
.plan-price { display: flex; align-items: baseline; gap: 4px; margin-bottom: 26px; }
.currency { font-size: 20px; }
.amount { font-size: 52px; font-weight: 700; line-height: 1; letter-spacing: -.06em; }
.period { color: var(--landing-muted); font-size: 13px; margin-left: 6px; }
.plan-features-list { list-style: none; margin: 0 0 30px; padding: 24px 0 0; border-top: 1px solid var(--landing-border); flex: 1; }
.plan-features-list li { display: flex; align-items: center; gap: 10px; margin-bottom: 13px; font-size: 13px; color: var(--landing-muted); line-height: 1.5; }
.check-icon { color: var(--theme-color); flex-shrink: 0; }
.plan-btn { width: 100%; min-height: 44px; border: 1px solid var(--landing-border); border-radius: 10px; color: var(--landing-ink); background: transparent; font-size: 13px !important; font-weight: 600 !important; }
.page-indicators { position: fixed; right: max(22px, env(safe-area-inset-right)); top: 50%; transform: translateY(-50%); display: flex; flex-direction: column; gap: 4px; z-index: 20; }
.indicator-dot { width: 28px; height: 28px; border: 0; background: transparent; display: grid; place-items: center; padding: 0; }
.indicator-dot::after { content: ''; width: 5px; height: 5px; border-radius: 6px; background: var(--landing-muted); opacity: .4; transition: height .25s, opacity .25s; }
.indicator-dot.active::after { height: 22px; background: var(--theme-color); opacity: 1; }
.scroll-arrow-container { position: fixed; bottom: calc(20px + env(safe-area-inset-bottom)); left: 50%; transform: translateX(-50%); z-index: 20; display: flex; flex-direction: column; align-items: center; gap: 3px; border: 0; background: transparent; color: var(--landing-muted); padding: 4px 16px; }
.scroll-arrow { line-height: 0; }
.scroll-text { font-size: 11px; letter-spacing: .05em; white-space: nowrap; }
.page-transition-mask { position: fixed; inset: 0; z-index: 100; background: var(--background-color); pointer-events: none; opacity: 0; transition: opacity .25s; &.active { opacity: 1; pointer-events: auto; } }
@media (hover: hover) {
  .primary-btn:hover, .secondary-btn:hover { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(var(--theme-color-rgb), .16); }
  .feature-card:hover, .landing-plan-card:hover { border-color: rgba(var(--theme-color-rgb), .5); }
  .plan-btn:hover, .enter-btn:hover { border-color: var(--theme-color); }
}
@media (max-width: 768px) {
  .brand-mark { left: max(20px, env(safe-area-inset-left)); top: calc(27px + env(safe-area-inset-top)); max-width: 32%; overflow: hidden; white-space: nowrap; font-size: 11px; }
  .top-toolbar { top: calc(16px + env(safe-area-inset-top)); right: max(16px, env(safe-area-inset-right)); gap: 6px; }
  .enter-btn { padding: 8px 12px; font-size: 11px !important; }
  .fullpage-section { padding-left: max(24px, env(safe-area-inset-left)); padding-right: max(40px, env(safe-area-inset-right)); }
  .hero-logo { width: 54px; height: 54px; margin-bottom: 24px; }
  .hero-highlights { gap: 10px 14px; font-size: 11px; }
  .hero-actions { margin-top: 28px; }
  .primary-btn, .secondary-btn { padding: 12px 18px; gap: 12px; }
  .intro-subtitle { font-size: 13px; margin-bottom: 24px; }
  .features-grid { grid-template-columns: 1fr; gap: 12px; }
  .feature-card, .landing-plan-card { backdrop-filter: none; }
  .feature-card { display: grid; grid-template-columns: 40px 1fr; gap: 6px 16px; padding: 20px; border-radius: 16px; }
  .feature-icon-wrapper { grid-row: 1 / 3; width: 40px; height: 40px; margin: 0; border-radius: 12px; }
  .feature-title { margin: 0; font-size: 15px; }
  .feature-desc { font-size: 12px; line-height: 1.7; }
  .plans-grid { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; padding: 14px 0 16px; gap: 14px; scrollbar-width: thin; scrollbar-color: var(--theme-color) transparent; }
  .landing-plan-card { flex: 0 0 88%; scroll-snap-align: center; padding: 28px 24px; }
  .page-indicators { right: max(4px, env(safe-area-inset-right)); }
}
@media (max-width: 380px) { .brand-mark { display: none; } }
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { transition: none !important; animation: none !important; scroll-behavior: auto !important; }
}
</style>
