<template>

  <div class="language-selector" :class="{ 'space-language': globe }" @keydown.esc="closeDropdown">

    <!-- 预加载所有国旗图标 -->

    <div class="preload-flags" aria-hidden="true" v-once>

      <img :src="vnFlag" alt="Tiếng Việt" class="preload-flag">

      <img :src="cnFlag" alt="中文" class="preload-flag">

      <img :src="gbFlag" alt="English" class="preload-flag">

      <img :src="hkFlag" alt="繁體中文" class="preload-flag">

      <img :src="jpFlag" alt="日本語" class="preload-flag">

      <img :src="krFlag" alt="한국어" class="preload-flag">

      <img :src="ruFlag" alt="Русский" class="preload-flag">

      <img :src="irFlag" alt="فارسی" class="preload-flag">

    </div>



    <button

      ref="trigger"
      type="button"
      class="language-btn"
      :aria-expanded="isOpen"
      :aria-label="$t('common.language') + ' · ' + currentName"

      @click="toggleDropdown"

      :title="$t('common.language')"

    >

      <IconWorld v-if="globe" :size="21" :stroke="1.6" aria-hidden="true" />
      <span v-else class="flag-icon">

        <transition name="flag-fade" mode="out-in">

          <span :key="currentLanguage" class="flag-container" v-html="getCurrentLanguageFlag()"></span>

        </transition>

      </span>

    </button>



    <transition name="fade">

      <div class="language-dropdown" v-if="isOpen" ref="dropdown">

        <button
          type="button"
          v-for="lang in languages"
          :lang="lang.code"
          :aria-pressed="currentLanguage === lang.code"

          :key="lang.code"

          class="language-item"

          :class="{ 'active': currentLanguage === lang.code }"

          @click="changeLanguage(lang.code)"

        >

          <span class="flag-icon" aria-hidden="true" v-html="lang.flag"></span>

          <span class="lang-name">{{ lang.name }}</span>

        </button>

      </div>

    </transition>

  </div>

</template>



<script>

import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue';

import { IconWorld } from '@tabler/icons-vue';
import { useI18n } from 'vue-i18n';

import { setLanguage } from '@/i18n';


import vnFlag from '@/assets/i18N/VN.svg';

import cnFlag from '@/assets/i18N/CN.svg';

import gbFlag from '@/assets/i18N/GB.svg';

import hkFlag from '@/assets/i18N/HK.svg';

import jpFlag from '@/assets/i18N/JP.svg';

import krFlag from '@/assets/i18N/KR.svg';

import ruFlag from '@/assets/i18N/RU.svg';

import irFlag from '@/assets/i18N/IR.svg';



export default {

  name: 'LanguageSelector',
  components: { IconWorld },
  props: { globe: Boolean },

  setup() {

    const { locale } = useI18n();

    const isOpen = ref(false);

    const dropdown = ref(null);
    const trigger = ref(null);
    const closeDropdown = () => {
      if (!isOpen.value) return;
      isOpen.value = false;
      trigger.value?.focus({ preventScroll: true });
    };



    const languages = [

      {

        code: 'zh-CN',

        name: '简体中文',

        flag: `<img src="${cnFlag}" alt="简体中文" class="flag-image" style="width: 100%; height: 100%; object-fit: cover;">`

      },

      {

        code: 'zh-TW',

        name: '繁體中文',

        flag: `<img src="${hkFlag}" alt="繁體中文" class="flag-image" style="width: 100%; height: 100%; object-fit: cover;">`

      },

      {

        code: 'en-US',

        name: 'English',

        flag: `<img src="${gbFlag}" alt="English" class="flag-image" style="width: 100%; height: 100%; object-fit: cover;">`

      },

      {

        code: 'ja-JP',

        name: '日本語',

        flag: `<img src="${jpFlag}" alt="日本語" class="flag-image" style="width: 100%; height: 100%; object-fit: cover;">`

      },

      {

        code: 'ko-KR',

        name: '한국어',

        flag: `<img src="${krFlag}" alt="한국어" class="flag-image" style="width: 100%; height: 100%; object-fit: cover;">`

      },

      {

        code: 'ru-RU',

        name: 'Русский',

        flag: `<img src="${ruFlag}" alt="Русский" class="flag-image" style="width: 100%; height: 100%; object-fit: cover;">`

      },

      {

        code: 'fa-IR',

        name: 'فارسی',

        flag: `<img src="${irFlag}" alt="فارسی" class="flag-image" style="width: 100%; height: 100%; object-fit: cover;">`

      },

      {

        code: 'vi-VN',

        name: 'Tiếng Việt',

        flag: `<img src="${vnFlag}" alt="Tiếng Việt" class="flag-image" style="width: 100%; height: 100%; object-fit: cover;">`

      },

    ];



    const currentLanguage = computed(() => locale.value);



    const currentName = computed(() => languages.find(lang => lang.code === currentLanguage.value)?.name || currentLanguage.value);

    const getCurrentLanguageFlag = () => {

      const lang = languages.find(l => l.code === currentLanguage.value);

      return lang ? lang.flag : '';

    };



    const toggleDropdown = () => {

      isOpen.value = !isOpen.value;



      if (isOpen.value) {

        nextTick(() => {

          if (dropdown.value) {

            const rect = dropdown.value.getBoundingClientRect();

            if (rect.right > window.innerWidth) {

              dropdown.value.style.right = '0';

              dropdown.value.style.left = 'auto';

            }

            if (rect.bottom > window.innerHeight) {

              dropdown.value.style.bottom = 'calc(100% + 8px)';

              dropdown.value.style.top = 'auto';

            }

          }

        });

      }

    };



    const changeLanguage = (langCode) => {

      setLanguage(langCode);
      closeDropdown();



      const event = new CustomEvent('languageChanged', { detail: langCode });

      window.dispatchEvent(event);

    };



    const handleClickOutside = (event) => {

      const selector = trigger.value?.parentElement;

      if (selector && !selector.contains(event.target)) {

        isOpen.value = false;

      }

    };



    onMounted(() => {

      document.addEventListener('click', handleClickOutside);

    });



    onUnmounted(() => {

      document.removeEventListener('click', handleClickOutside);

    });



    return {

      isOpen,

      languages,

      currentLanguage,

      toggleDropdown,
      trigger,
      closeDropdown,
      currentName,

      changeLanguage,

      dropdown,

      getCurrentLanguageFlag,
      vnFlag,
      cnFlag,
      gbFlag,
      hkFlag,
      jpFlag,
      krFlag,
      ruFlag,
      irFlag

    };

  }

};

</script>



<style lang="scss" scoped>

.language-selector {

  position: relative;

  display: inline-block;

}



.preload-flags {

  position: absolute;

  width: 0;

  height: 0;

  overflow: hidden;

  opacity: 0;

  pointer-events: none;

  z-index: -1000;



  .preload-flag {

    width: 1px;

    height: 1px;

  }

}



.language-btn {

  display: flex;

  align-items: center;

  justify-content: center;

  width: 40px;

  height: 40px;

  border-radius: 50%;

  background-color: var(--card-background);

  border: 1px solid var(--border-color);

  color: var(--text-color);

  cursor: pointer;

  transition: all 0.3s ease;

  padding: 6px;

  overflow: hidden;

  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08);



  &:hover {

    background-color: rgba(var(--theme-color-rgb), 0.1);

    border-color: var(--theme-color);

    transform: translateY(-2px);

    box-shadow: 0 3px 8px rgba(0, 0, 0, 0.15);

  }



  .flag-icon {

    width: 100%;

    height: 100%;

    display: flex;

    align-items: center;

    justify-content: center;

    border-radius: 50%;

    overflow: hidden;



    .flag-container {

      width: 100%;

      height: 100%;

      display: flex;

      align-items: center;

      justify-content: center;

    }



    img {

      width: 100%;

      height: 100%;

      object-fit: cover;

      border-radius: 50%;

      box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.04);

      transition: transform 0.3s ease, opacity 0.3s ease;

    }



    svg {

      width: 100%;

      height: 100%;

      object-fit: cover;

      transition: transform 0.3s ease, opacity 0.3s ease;

    }

  }

}



.language-dropdown {

  position: absolute;

  top: calc(100% + 8px);

  right: 0;

  min-width: 130px;

  background: rgba(var(--card-background-rgb), 0.9);

  backdrop-filter: blur(10px);

  -webkit-backdrop-filter: blur(10px);

  border-radius: 12px;

  box-shadow: none;

  border: 1px solid var(--border-color);

  z-index: 200;

  overflow: hidden;

  padding: 6px;

}



.language-item {
  width: 100%;
  color: inherit;
  &:focus-visible { outline-offset: -3px; }

  padding: 10px 12px;

  border-radius: 8px;

  cursor: pointer;

  transition: all 0.2s ease;

  white-space: nowrap;

  font-size: 14px;

  display: flex;

  align-items: center;

  gap: 12px;

  margin-bottom: 4px;

  &:last-child {

    margin-bottom: 0;

  }



  .flag-icon {

    width: 24px;

    height: 16px;

    flex-shrink: 0;

    display: flex;

    align-items: center;

    justify-content: center;

    border-radius: 3px;

    overflow: hidden;

    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);



    img {

      width: 100%;

      height: 100%;

      object-fit: cover;

      border-radius: 3px;

    }



    svg {

      width: 100%;

      height: 100%;

      object-fit: cover;

    }

  }



  &:hover {

    background-color: rgba(var(--theme-color-rgb), 0.1);

    transform: none;

  }



  &.active {

    background-color: rgba(var(--theme-color-rgb), 0.2);

    color: var(--theme-color);

    font-weight: 500;

  }

}



.fade-enter-active,
.fade-leave-active {
  transform-origin: top right;
  transition: opacity var(--motion-quick), translate var(--motion-settle) var(--ease-out),
              scale var(--motion-settle) var(--ease-out);
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  translate: 0 -5px;
  scale: .98;
}

.flag-fade-enter-active,

.flag-fade-leave-active {

  transition: opacity var(--motion-quick), transform var(--motion-settle) var(--ease-out);

}



.flag-fade-enter-from {

  opacity: 0;

  transform: scale(0.8);

}



.flag-fade-leave-to {

  opacity: 0;

  transform: scale(1.2);

}



.space-language {
  .language-btn {
    width: 42px;
    height: 42px;
    background: var(--glass);
    transition: border-color .18s, background-color .18s, scale .15s;
    &:hover, &[aria-expanded="true"] {
      transform: none;
      color: var(--accent);
      background-color: #8be8ff12;
      border-color: #a0e7ff66;
    }
    &:active { scale: .95; }
    border: 1px solid var(--line);
    color: var(--ink);
    box-shadow: none;
  }
  // Public navigation stays dark even when the account theme is light.
  .language-dropdown {
    min-width: 174px;
    max-height: calc(100svh - 96px - env(safe-area-inset-top) - env(safe-area-inset-bottom));
    overflow-y: auto;
    background: #101b32;
    border-color: var(--line);
    box-shadow: 0 12px 36px #02061766;
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }
  .language-item {
    min-height: 44px;
    font-size: 16px;
    line-height: 1.4;
    font-weight: 500;
    color: var(--ink);
    transition: background-color .15s ease;
  }
  .language-item:hover, .language-item:focus-visible { background: #21324f; outline-offset: -3px; }
  .language-item.active {
    background: #163b50;
    color: #a4f4ff;
    font-weight: 600;
  }
  .language-item.active::after {
    content: '';
    margin-inline-start: auto;
    flex: none;
    width: 6px;
    height: 11px;
    border: solid currentColor;
    border-width: 0 2px 2px 0;
    transform: translateY(-1px) rotate(45deg);
  }
}
</style>
