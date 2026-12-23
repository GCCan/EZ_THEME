<template>
  <nav class="slide-tabs-container">
    <div class="slide-tabs-wrapper">
      <div class="slide-tabs-nav" ref="tabsNav">
        <router-link
          v-for="item in navItems"
          :key="item.name"
          :to="item.path"
          class="nav-item"
          :class="{ active: currentRoute === item.name }"
          :title="$t(`menu.${item.i18nKey}`)"
          :aria-label="$t(`menu.${item.i18nKey}`)"
        >
          <span class="nav-icon" aria-hidden="true"><component :is="icons[item.icon]" /></span>
          <span class="nav-text">{{ $t(`menu.${item.i18nKey}`) }}</span>
          <span v-if="item.name === 'Invite' && INVITE_CONFIG?.showCommissionBadge" class="badge-dot">{{ $t('menu.commission') }}</span>
          <span v-if="item.name === 'Shop' && SHOP_CONFIG?.showHotSaleBadge" class="badge-dot">{{ $t('menu.hotSale') }}</span>
        </router-link>
        <div class="slider-indicator" :style="sliderStyle" aria-hidden="true"></div>
      </div>
    </div>
  </nav>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { useRoute } from 'vue-router';
import { INVITE_CONFIG, SHOP_CONFIG, NAVIGATION_CONFIG } from '@/utils/baseConfig';
import IconDashboard from '@/components/icons/IconDashboard.vue';
import IconShop from '@/components/icons/IconShop.vue';
import IconInvite from '@/components/icons/IconInvite.vue';
import IconFileText from '@/components/icons/IconFileText.vue';
import IconWallet from '@/components/icons/IconWallet.vue';
import IconUser from '@/components/icons/IconUser.vue';
import IconMore from '@/components/icons/IconMore.vue';
import {
  IconServer,
  IconChartBar,
  IconHeadset
} from '@tabler/icons-vue';


const icons = { IconDashboard, IconShop, IconInvite, IconMore, IconFileText, IconHeadset, IconServer, IconChartBar, IconWallet, IconUser };
const route = useRoute();
const currentRoute = computed(() => route.meta.activeNav || route.name);
const tabsNav = ref(null);
const sliderStyle = ref({ opacity: 0 });
const compact = window.matchMedia('(max-width: 904px)');
const isSmallScreen = ref(compact.matches);
const updateScreen = () => { isSmallScreen.value = compact.matches; };

const navItems = computed(() => {
  // 基础导航项
  const baseNavItems = [
      { title: 'Dashboard', path: '/dashboard', name: 'Dashboard', icon: 'IconDashboard', i18nKey: 'dashboard' },
      { title: 'Shop', path: '/shop', name: 'Shop', icon: 'IconShop', i18nKey: 'shop' },
  ];
  // 获取第三、第四个导航项配置
  const thirdNavItem = NAVIGATION_CONFIG?.thirdNavItem || 'invite';
  const fourthNavItem = NAVIGATION_CONFIG?.fourthNavItem || '';
  // 导航项配置映射（可复用）
  const navMap = {
    docs: { title: 'Docs', path: '/docs', name: 'Docs', icon: 'IconFileText', i18nKey: 'docs' },
    invite: { title: 'Invite', path: '/invite', name: 'Invite', icon: 'IconInvite', i18nKey: 'invite' },
    tickets: {
      title: 'Tickets',
      path: isSmallScreen.value ? '/mobile/tickets' : '/tickets',
      name: 'Tickets',
      icon: 'IconHeadset',
      i18nKey: 'tickets'
    },
    nodes: { title: 'Nodes', path: '/nodes', name: 'Nodes', icon: 'IconServer', i18nKey: 'nodes' },
    orders: { title: 'Orders', path: '/orders', name: 'Orders', icon: 'IconShop', i18nKey: 'orders' },
    traffic: { title: 'Traffic', path: '/trafficlog', name: 'Traffic', icon: 'IconChartBar', i18nKey: 'traffic' },
    wallet: { title: 'Wallet', path: '/wallet/deposit', name: 'Wallet', icon: 'IconWallet', i18nKey: 'wallet' },
    profile: { title: 'Profile', path: '/profile', name: 'Profile', icon: 'IconUser', i18nKey: 'profile' }
  };
  // 添加配置的第三个导航项（有效值才插入）
  const third = navMap[thirdNavItem];
  if (third) {
    baseNavItems.push(third);
  }
  // 可选：添加第四个导航项（非空、有效且不与第三重复时插入）
  const fourth = fourthNavItem && navMap[fourthNavItem] ? navMap[fourthNavItem] : null;
  if (fourth && fourth.i18nKey !== (third?.i18nKey)) {
    baseNavItems.push(fourth);
  }
  // 添加更多选项
  baseNavItems.push({ title: 'More', path: '/more', name: 'More', icon: 'IconMore', i18nKey: 'more' });
  return baseNavItems;
});

// Measure after Vue updates the route, or when translated labels change width.
function alignIndicator() {
  const active = tabsNav.value?.querySelector('.nav-item.active');
  sliderStyle.value = active ? {
    width: active.offsetWidth + 'px',
    transform: `translateX(${active.offsetLeft}px)`,
    opacity: 1
  } : { opacity: 0 };
}

let observer;
watch(currentRoute, alignIndicator, { flush: 'post' });
onMounted(() => {
  compact.addEventListener('change', updateScreen);
  observer = new ResizeObserver(alignIndicator);
  observer.observe(tabsNav.value);
  tabsNav.value.querySelectorAll('.nav-item').forEach(item => observer.observe(item));
  alignIndicator();
});
onBeforeUnmount(() => {
  compact.removeEventListener('change', updateScreen);
  observer?.disconnect();
});
</script>

<style lang="scss" scoped>
.slide-tabs-container {
  position: fixed;
  top: 18px;
  left: 50%;
  transform: translateX(-50%);
  width: max-content;
  max-width: calc(100% - 460px);
  z-index: 10;
}
.slide-tabs-wrapper {
  background: rgba(var(--card-background-rgb), 0.94);
  backdrop-filter: blur(14px);
  padding: 5px;
  border-radius: 26px;
  border: 1px solid var(--card-border-color);
  box-shadow: var(--surface-raised);
}
.slide-tabs-nav {
  display: flex;
  position: relative;
}
.nav-item {
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  z-index: 1;
  min-width: 0;
  min-height: 38px;
  padding: 0 14px;
  gap: 6px;
  border-radius: 22px;
  color: var(--secondary-text-color);
  font-size: 14px;
  font-weight: 500;
  transition: color 150ms, background-color 150ms;
  &:focus-visible {
    outline: 2px solid var(--theme-color);
    outline-offset: -2px;
  }
  &.active {
    color: var(--text-color);
    .nav-icon { color: var(--theme-foreground); }
  }
  &:active { background: rgba(var(--theme-color-rgb), 0.12); }
  @media (hover: hover) {
    &:hover:not(.active) {
      color: var(--text-color);
      background: rgba(var(--theme-color-rgb), 0.06);
    }
  }
}
.nav-text {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.nav-icon { display: flex; flex: none; }
.nav-icon :deep(svg) { width: 19px; height: 19px; }
.badge-dot {
  position: absolute;
  top: -5px;
  right: 0;
  background: #cf344d;
  color: white;
  border-radius: 10px;
  padding: 1px 5px;
  font-size: 10px;
  font-weight: 600;
  line-height: 1.25;
  white-space: nowrap;
}
.slider-indicator {
  position: absolute;
  inset: 0 auto 0 0;
  background: rgba(var(--theme-color-rgb), 0.11);
  border-radius: 22px;
  border: 1px solid rgba(var(--theme-color-rgb), 0.24);
  pointer-events: none;
  transition: transform 220ms ease-out, width 220ms ease-out, opacity 120ms;
}
@media (min-width: 769px) and (max-width: 1050px) {
  .nav-item { width: 52px; padding: 0; }
  .nav-text { display: none; }
}
@media (max-width: 768px) {
  .slide-tabs-container {
    top: auto;
    bottom: calc(10px + env(safe-area-inset-bottom));
    width: calc(100% - 20px);
    max-width: 450px;
  }
  .slide-tabs-wrapper { border-radius: 22px; padding: 4px; }
  .nav-item {
    flex: 1;
    flex-direction: column;
    gap: 3px;
    height: 60px;
    padding: 6px 1px 2px;
    border-radius: 18px;
    font-size: 12px;
  }
  .nav-icon :deep(svg) { width: 21px; height: 21px; }
  .nav-text { max-width: 100%; }
  .badge-dot { right: 2px; top: -4px; }
  .slider-indicator { border-radius: 18px; }
}
</style>
