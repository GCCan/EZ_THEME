<template>
  <div class="access-page">
    <div class="access-sky" aria-hidden="true">
      <div class="access-earth">
        <OrbitalScene />
      </div>
    </div>
    <header class="access-bar">
      <router-link to="/">
        <img v-if="SITE_CONFIG.showLogo" src="/images/logo.png" alt="" width="32" height="32" />
        <span>{{ SITE_CONFIG.siteName }}</span>
      </router-link>
      <LanguageSelector globe />
    </header>
    <slot />
  </div>
</template>

<script setup>
import { onMounted, onUnmounted } from 'vue';
import { SITE_CONFIG } from '@/utils/baseConfig';
import LanguageSelector from '@/components/common/LanguageSelector.vue';
import OrbitalScene from '@/views/landing/OrbitalScene.vue';

const tint = document.createElement('meta');
tint.name = 'theme-color';
tint.content = '#050608';
onMounted(() => document.head.prepend(tint));
onUnmounted(() => tint.remove());
</script>

<style lang="scss" src="./access.scss"></style>
