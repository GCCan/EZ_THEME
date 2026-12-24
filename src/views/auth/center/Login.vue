<template>
  <AuthShell>
    <div class="access-card">
      <div class="auth-header">
        <h1 class="auth-title">{{ $t('auth.loginTitle') }}</h1>
        <p class="auth-subtitle">{{ $t('auth.loginSubtitle') }}</p>
      </div>
      <form class="auth-form" @submit.prevent="handleLogin">
        <div class="form-group">
          <label for="email">{{ $t('common.email') }} <span class="required">*</span></label>
          <div class="input-with-icon">
            <IconMail class="input-icon" />
            <input
              type="email" autocapitalize="none" spellcheck="false"
              id="email" autocomplete="username"
              v-model="formData.email"
              class="form-control"
              :placeholder="$t('auth.emailPlaceholder')"
              required
            />
          </div>
          <div v-if="errors.email" class="error-message">{{ errors.email }}</div>
        </div>
        <div class="form-group">
          <label for="password">{{ $t('common.password') }} <span class="required">*</span></label>
          <div class="input-with-icon">
            <IconLock class="input-icon" />
            <input
              :type="showPassword ? 'text' : 'password'"
              id="password" autocomplete="current-password"
              v-model="formData.password"
              class="form-control"
              :placeholder="$t('auth.passwordPlaceholder')"
              required
            />
            <button type="button" class="password-toggle" :aria-pressed="showPassword"
              :aria-label="$t('common.password')"
              @click="showPassword = !showPassword">
              <IconEye v-if="!showPassword" />
              <IconEyeOff v-else />
            </button>
          </div>
          <div v-if="errors.password" class="error-message">{{ errors.password }}</div>
        </div>
        <div class="form-options">
          <div class="remember-me">
            <label class="checkbox-container">
              <input type="checkbox" v-model="formData.rememberMe" />
              <span class="checkbox-label">{{ $t('common.rememberMe') }}</span>
            </label>
          </div>
          <router-link to="/forgot-password" class="forgot-password">
            {{ $t('common.forgotPassword') }}
          </router-link>
        </div>
        <button
          type="submit"
          class="btn btn-primary btn-block"
          :disabled="loading"
        >
          <span v-if="loading" class="loading-wrapper">
            <span>{{ $t('common.loading') }}</span>
          </span>
          <span v-else>
            {{ $t('common.login') }}
            <IconArrowRight class="icon-right" />
          </span>
        </button>
      </form>
      <div class="auth-footer">
        <div class="auth-divider">
          <span class="auth-divider-text">{{ $t('auth.noAccount') }}</span>
        </div>
        <router-link to="/register" class="btn btn-secondary btn-block">
          {{ $t('auth.createAccount') }}
        </router-link>
      </div>
    </div>
    <!-- 自定义弹窗 -->
    <AuthPopup
      :show-popup="showAuthPopup"
      :title="authPopupConfig.title"
      :content="authPopupConfig.content"
      :cooldown-hours="authPopupConfig.cooldownHours"
      :close-wait-seconds="authPopupConfig.closeWaitSeconds"
      @close="handleAuthPopupClose"
    />
  </AuthShell>
</template>



<script>

import { ref, reactive, onMounted } from 'vue';

import { useRouter } from 'vue-router';

import { useI18n } from 'vue-i18n';

import { useToast } from '@/composables/useToast';

import AuthShell from './AuthShell.vue';

import IconMail from '@/components/icons/IconMail.vue';

import IconLock from '@/components/icons/IconLock.vue';

import IconArrowRight from '@/components/icons/IconArrowRight.vue';

import IconEye from '@/components/icons/IconEye.vue';

import IconEyeOff from '@/components/icons/IconEyeOff.vue';

import { login, checkLoginStatus } from '@/api/auth';

import { validateEmail, validateRequired } from '@/utils/validators';



import DomainAuthAlert from '@/components/common/DomainAuthAlert.vue';

import { handleTokenLogin, hasVerifyToken } from '@/utils/tokenLogin';

import { AUTH_CONFIG } from '@/utils/baseConfig';

import AuthPopup from '@/components/auth/AuthPopup.vue';

import { shouldShowAuthPopup } from '@/utils/authPopupState';


export default {

  name: 'LoginView',

  components: {

    AuthShell,

    IconMail,

    IconLock,

    IconArrowRight,

    IconEye,

    IconEyeOff,

    DomainAuthAlert,

    AuthPopup

  },



  setup() {

    const router = useRouter();

    const { t } = useI18n();

    const { showToast } = useToast();

    const formData = reactive({

      email: '',

      password: '',

      rememberMe: false

    });



    const errors = reactive({

      email: '',

      password: ''

    });



    const loading = ref(false);



    const showPassword = ref(false);



    const showAuthPopup = ref(false);

    const authPopupConfig = reactive({

      title: AUTH_CONFIG.popup?.title || '',

      content: AUTH_CONFIG.popup?.content || '',

      cooldownHours: AUTH_CONFIG.popup?.cooldownHours || 24,

      closeWaitSeconds: AUTH_CONFIG.popup?.closeWaitSeconds || 0

    });



    const handleAuthPopupClose = () => {

      showAuthPopup.value = false;

    };







    onMounted(async () => {





      const hasToken = hasVerifyToken();



      if (hasToken) {

        loading.value = true;



        try {

          const tokenLoginResult = await handleTokenLogin({

            onLoginSuccess: () => {


            }

          });





          if (tokenLoginResult.success) {

            return;

          }

        } catch (error) {

          console.error('令牌登录过程中出错:', error);

        } finally {

          loading.value = false;

        }

      }



      const urlParams = new URLSearchParams(window.location.search);

      const isJustLoggedOut = urlParams.get('logout') === 'true';



      if (isJustLoggedOut) {


        showToast(t('auth.logoutSuccess'), 'success', 3000);



        if (window.history && window.history.replaceState) {

          const newUrl = window.location.href.replace('?logout=true', '').replace('&logout=true', '');

          window.history.replaceState({}, document.title, newUrl);

        }



        return;

      }



      showAuthPopup.value = shouldShowAuthPopup(AUTH_CONFIG.popup);



      try {

        if (window._isLoggingOut === true) {


          return;

        }



        const loginStatus = checkLoginStatus();



        if (loginStatus) {


          showToast(t('auth.alreadyLoggedIn'), 'info');

          setTimeout(() => {

            router.push('/dashboard');

          }, 500);

        }

      } catch (error) {

        console.error("登录状态检查失败", error);

      }

    });



    const validateForm = () => {

      let isValid = true;



      errors.email = '';

      errors.password = '';



      if (!validateRequired(formData.email)) {

        errors.email = t('validation.emailRequired');

        isValid = false;

      } else if (!validateEmail(formData.email)) {

        errors.email = t('validation.emailInvalid');

        isValid = false;

      }



      if (!validateRequired(formData.password)) {

        errors.password = t('validation.passwordRequired');

        isValid = false;

      }



      return isValid;

    };



    const handleLogin = async () => {

      if (!validateForm()) {

        return;

      }



      loading.value = true;



      try {

        const response = await login(formData);



        showToast(response.message || t('auth.loginSuccess'), 'success', 3000);



        setTimeout(() => {

          router.push('/dashboard');

        }, 300);

      } catch (error) {

        showToast(error.response?.message || error.message || t('auth.loginFailed'), 'error');

      } finally {

        loading.value = false;

      }

    };

    return {

      formData,

      errors,

      loading,

      showPassword,

      handleLogin,



      showAuthPopup,

      authPopupConfig,

      handleAuthPopupClose

    };

  }

};

</script>
