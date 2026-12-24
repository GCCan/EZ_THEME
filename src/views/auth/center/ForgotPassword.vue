<template>
  <AuthShell>
    <div class="access-card">
      <div class="auth-header">
        <h1 class="auth-title">{{ $t('auth.forgotPasswordTitle') }}</h1>
        <p class="auth-subtitle">{{ $t('auth.forgotPasswordSubtitle') }}</p>
      </div>
      <form class="auth-form" @submit.prevent="handleSubmit">
        <div class="form-group">
          <label for="email">{{ $t('common.email') }} <span class="required">*</span></label>
          <div class="input-with-icon">
            <IconMail class="input-icon" />
            <input
              type="email" autocapitalize="none" spellcheck="false"
              id="email" autocomplete="email"
              class="form-control"
              v-model="formData.email"
              :placeholder="$t('auth.emailPlaceholder')"
            />
          </div>
          <div v-if="errors.email" class="error-message">{{ errors.email }}</div>
        </div>
        <div class="form-group">
          <label for="verificationCode">{{ $t('common.verificationCode') }} <span class="required">*</span></label>
          <div class="input-with-button">
            <div class="input-with-icon verification-input" :data-placeholder="$t('auth.codePlaceholder')">
              <IconCode class="input-icon" />
              <input
                type="text"
                id="verificationCode" size="1" autocomplete="one-time-code"
                class="form-control"
                v-model="formData.verificationCode"
                :placeholder="$t('auth.codePlaceholder')"
              />
            </div>
            <button
              class="send-code-btn" :class="{ cooling: cooldown > 0 }"
              @click="sendVerificationCode"
              :disabled="!isValidEmail(formData.email) || cooldown > 0 || loading"
              type="button"
            >
              <IconSend class="icon-left" />
              <span>{{ $t('common.sendCode') }}</span>
              <span v-if="cooldown > 0" class="countdown">{{ cooldown }}s</span>
            </button>
          </div>
          <div v-if="errors.verificationCode" class="error-message">{{ errors.verificationCode }}</div>
        </div>
        <div class="form-group">
          <label for="newPassword">{{ $t('auth.newPassword') }} <span class="required">*</span></label>
          <div class="input-with-icon">
            <IconLock class="input-icon" />
            <input
              :type="showPassword ? 'text' : 'password'"
              id="newPassword" autocomplete="new-password"
              class="form-control"
              v-model="formData.newPassword"
              :placeholder="$t('auth.newPasswordPlaceholder')"
            />
            <button type="button" class="password-toggle" :aria-pressed="showPassword"
              :aria-label="$t('auth.newPassword')"
              @click="showPassword = !showPassword">
              <IconEye v-if="!showPassword" />
              <IconEyeOff v-else />
            </button>
          </div>
          <div v-if="errors.newPassword" class="error-message">{{ errors.newPassword }}</div>
        </div>
        <div class="form-group">
          <label for="confirmPassword">{{ $t('common.confirmPassword') }} <span class="required">*</span></label>
          <div class="input-with-icon">
            <IconLock class="input-icon" />
            <input
              :type="showConfirmPassword ? 'text' : 'password'"
              id="confirmPassword" autocomplete="new-password"
              class="form-control"
              v-model="formData.confirmPassword"
              :placeholder="$t('auth.confirmPasswordPlaceholder')"
            />
            <button type="button" class="password-toggle" :aria-pressed="showConfirmPassword"
              :aria-label="$t('common.confirmPassword')"
              @click="showConfirmPassword = !showConfirmPassword">
              <IconEye v-if="!showConfirmPassword" />
              <IconEyeOff v-else />
            </button>
          </div>
          <div v-if="errors.confirmPassword" class="error-message">{{ errors.confirmPassword }}</div>
        </div>
        <button
          class="btn btn-primary btn-block"
          :disabled="loading || !formData.email || !formData.verificationCode || !formData.newPassword || !formData.confirmPassword"
          type="submit"
        >
          <span v-if="loading" class="loading-wrapper">
            <span>{{ $t('common.loading') }}</span>
          </span>
          <span v-else>
            {{ $t('common.resetPassword') }}
            <IconArrowRight class="icon-right" />
          </span>
        </button>
      </form>
      <div class="auth-footer">
        <div class="auth-divider">
          <span class="auth-divider-text">{{ $t('auth.rememberPassword') }}</span>
        </div>
        <router-link to="/login" class="btn btn-secondary btn-block">
          {{ $t('common.login') }}
        </router-link>
      </div>
    </div>
    <!-- 验证码弹窗 -->
    <div class="captcha-modal" v-if="showCaptchaModal" :class="{ 'closing': isClosingModal }">
      <div class="captcha-modal-overlay" @click="closeCaptchaModal"></div>
      <div class="captcha-modal-content" :class="{ 'closing': isClosingModal }">
        <div class="captcha-modal-header">
          <h3>{{ $t('auth.captcha') }}</h3>
          <button class="close-btn" @click="closeCaptchaModal">
            <span>&times;</span>
          </button>
        </div>
        <div class="captcha-modal-body">
          <p>{{ $t('auth.captchaRequired') }}</p>
          <!-- Google reCAPTCHA -->
          <div v-if="captchaConfig.type === 'google'" class="google-captcha" @click.stop>
            <div id="modal-recaptcha"></div>
          </div>
          <!-- Cloudflare Turnstile -->
          <div v-else-if="captchaConfig.type === 'cloudflare'" class="cloudflare-captcha" @click.stop>
            <div id="modal-turnstile"></div>
          </div>
        </div>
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

import { reactive, ref, onMounted, onBeforeUnmount, getCurrentInstance, onActivated } from 'vue';

import { useRouter } from 'vue-router';

import { useI18n } from 'vue-i18n';

import AuthShell from './AuthShell.vue';

import { isValidEmail } from '@/utils/validators';

import { useToast } from '@/composables/useToast';

import IconMail from '@/components/icons/IconMail.vue';

import IconCode from '@/components/icons/IconCode.vue';

import IconLock from '@/components/icons/IconLock.vue';

import IconArrowRight from '@/components/icons/IconArrowRight.vue';

import IconSend from '@/components/icons/IconSend.vue';

import IconEye from '@/components/icons/IconEye.vue';

import IconEyeOff from '@/components/icons/IconEyeOff.vue';

import { resetPassword, sendEmailVerify, checkLoginStatus, getWebsiteConfig } from '@/api/auth';


import DomainAuthAlert from '@/components/common/DomainAuthAlert.vue';

import { CAPTCHA_CONFIG, AUTH_CONFIG } from '@/utils/baseConfig';

import AuthPopup from '@/components/auth/AuthPopup.vue';

import { shouldShowAuthPopup } from '@/utils/authPopupState';
import { applyCaptchaToken } from '@/utils/captcha';



window.onCaptchaForgotPasswordVerified = function(response) {

  if (window._forgotPasswordInstance) {

    window._forgotPasswordInstance.handleCaptchaResponse(response);

  }

};



window.onCaptchaForgotPasswordModalVerified = function(response) {

  if (window._forgotPasswordInstance) {

    window._forgotPasswordInstance.handleCaptchaModalResponse(response);

  }

};



let isGoogleModalRecaptchaRendered = false;



export default {

  name: 'ForgotPasswordView',

  components: {

    AuthShell,

    IconMail,

    IconCode,

    IconLock,

    IconArrowRight,

    IconSend,

    IconEye,

    IconEyeOff,

    DomainAuthAlert,

    AuthPopup

  },

  setup() {

    const router = useRouter();

    const { t } = useI18n();

    const { showToast } = useToast();

    const loading = ref(false);

    const cooldown = ref(0);

    const configLoaded = ref(false);



    const showCaptchaModal = ref(false);

    const captchaModalResponse = ref('');

    const isClosingModal = ref(false);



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



    const config = reactive({

      is_email_verify: 1,

      is_recaptcha: 0,

      recaptcha_site_key: ''

    });



    const captchaConfig = reactive({

      type: CAPTCHA_CONFIG.captchaType,

      siteKey: '',

      verifyUrl: CAPTCHA_CONFIG[CAPTCHA_CONFIG.captchaType]?.verifyUrl || ''

    });



    const formData = reactive({

      email: '',

      verificationCode: '',

      newPassword: '',

      confirmPassword: ''

    });



    const errors = reactive({

      email: '',

      verificationCode: '',

      newPassword: '',

      confirmPassword: ''

    });



    const showPassword = ref(false);

    const showConfirmPassword = ref(false);



    const captchaResponse = ref('');



    const app = getCurrentInstance();



    if (app && app.proxy) {

      window._forgotPasswordInstance = {

        handleCaptchaResponse: (response) => {

          captchaResponse.value = response;

        },

        handleCaptchaModalResponse: (response) => {



          if (response && typeof response === 'string' && response.trim().length > 0) {

            captchaModalResponse.value = response;



            setTimeout(() => {

              closeCaptchaModal();

              sendVerificationCodeWithCaptcha(response);

            }, 300);
          } else {

          }

        }

      };

    }



    const fetchWebsiteConfig = async () => {

      try {

        const response = await getWebsiteConfig();

        if (response && response.data) {

          Object.assign(config, response.data);



          if (config.is_recaptcha === 1) {

            if (config.captcha_type === 'turnstile') {
              captchaConfig.type = 'cloudflare';
            } else if (config.captcha_type === 'recaptcha') {
              captchaConfig.type = 'google';
            }

            captchaConfig.siteKey = captchaConfig.type === 'cloudflare'
              ? (config.turnstile_site_key || config.recaptcha_site_key)
              : config.recaptcha_site_key;



            await loadCaptchaScript();

          }



          configLoaded.value = true;



          showAuthPopup.value = shouldShowAuthPopup(AUTH_CONFIG.popup);

        }

      } catch (error) {

        showToast(t('messages.configLoadFailed'), 'error');

      }

    };



    const loadCaptchaScript = () => {

      return new Promise((resolve) => {

        if (config.is_recaptcha !== 1 || !captchaConfig.siteKey) {

          resolve();

          return;

        }



        if (captchaConfig.type === 'google' && window.grecaptcha) {

          isGoogleModalRecaptchaRendered = false;

          resolve();

          return;

        }



        if (window.turnstile && captchaConfig.type === 'cloudflare') {




          try {

            if (window.turnstile.reset) {

              window.turnstile.reset();

            }



            const modalContainer = document.getElementById('modal-turnstile');

            if (modalContainer) {

              modalContainer.innerHTML = '';



              setTimeout(() => {

                window.turnstile.render('#modal-turnstile', {

                  'sitekey': captchaConfig.siteKey,

                  'callback': function(token) {

                    if (window._forgotPasswordInstance) {

                      window._forgotPasswordInstance.handleCaptchaModalResponse(token);

                    }

                  },

                  'theme': 'dark',

                  'retry': 'auto',
                  'retry-interval': 5000,
                  'refresh-expired': 'manual',
                  'tabindex': 0,
                  'execution': 'render'
                });



                resolve();

              }, 100);

              return;

            }

          } catch (e) {

            console.error('重置Turnstile失败，将尝试重新加载脚本', e);

          }

        }



        const cleanupExistingCaptcha = () => {

          const recaptchaContainer = document.getElementById('modal-recaptcha');

          if (recaptchaContainer) {

            recaptchaContainer.innerHTML = '';

          }



          const turnstileContainer = document.getElementById('modal-turnstile');

          if (turnstileContainer) {

            turnstileContainer.innerHTML = '';

          }



          isGoogleModalRecaptchaRendered = false;

        };



        cleanupExistingCaptcha();



        if (!window.turnstile || captchaConfig.type !== 'cloudflare') {

          const script = document.createElement('script');



          if (captchaConfig.type === 'google') {

            const googleVerifyUrl = 'https://www.recaptcha.net';

            script.src = `${googleVerifyUrl}/recaptcha/api.js?onload=captchaScriptLoaded&render=explicit`;

          } else if (captchaConfig.type === 'cloudflare') {

            script.src = `https://challenges.cloudflare.com/turnstile/v0/api.js?onload=captchaScriptLoaded&render=explicit`;

          }



          script.async = true;

          script.defer = true;



          window.captchaScriptLoaded = () => {


            setTimeout(() => {

              resolve();

            }, 100);

          };



          document.head.appendChild(script);

        } else {

          resolve();

        }

      });

    };



    const showCaptchaModalDialog = () => {

      showCaptchaModal.value = true;

      captchaModalResponse.value = '';



      const renderCaptcha = async () => {

        if (config.is_recaptcha === 1 && captchaConfig.siteKey) {

          await loadCaptchaScript();



          setTimeout(() => {

            if (captchaConfig.type === 'google' && window.grecaptcha) {

              const container = document.getElementById('modal-recaptcha');

              if (container && !isGoogleModalRecaptchaRendered) {

                container.innerHTML = '';



                try {

                  window.grecaptcha.render('modal-recaptcha', {

                    'sitekey': captchaConfig.siteKey,

                    'callback': 'onCaptchaForgotPasswordModalVerified',

                    'theme': 'dark'

                  });

                  isGoogleModalRecaptchaRendered = true;

                } catch (error) {

                  console.error('Google reCAPTCHA渲染错误:', error);

                  if (error.toString().includes('has already been rendered')) {

                    isGoogleModalRecaptchaRendered = true;

                  } else {

                    isGoogleModalRecaptchaRendered = false;

                  }

                }

              }

            } else if (captchaConfig.type === 'cloudflare' && window.turnstile) {

              const container = document.getElementById('modal-turnstile');

              if (container) {

                container.innerHTML = '';



                if (window.turnstile.reset) {

                  try {

                    window.turnstile.reset();

                  } catch (e) {


                  }

                }



                try {

                  window.turnstile.render('#modal-turnstile', {

                    'sitekey': captchaConfig.siteKey,

                    'callback': function(token) {

                      if (window._forgotPasswordInstance) {

                        window._forgotPasswordInstance.handleCaptchaModalResponse(token);

                      }

                    },

                    'theme': 'dark',

                    'retry': 'auto',
                    'retry-interval': 5000,
                    'refresh-expired': 'manual',
                    'tabindex': 0,
                    'execution': 'render'
                  });

                } catch (error) {

                  console.error('Turnstile渲染错误:', error);



                  const scripts = document.getElementsByTagName('script');

                  for (let i = scripts.length - 1; i >= 0; i--) {

                    if (scripts[i].src.includes('turnstile')) {

                      scripts[i].parentNode.removeChild(scripts[i]);

                    }

                  }



                  setTimeout(() => {

                    const script = document.createElement('script');

                    script.src = `https://challenges.cloudflare.com/turnstile/v0/api.js?onload=captchaScriptLoaded&render=explicit`;

                    script.async = true;

                    script.defer = true;

                    document.head.appendChild(script);

                  }, 500);

                }

              } else {

                console.error('找不到modal-turnstile容器');

              }

            } else {

              console.error('验证码脚本未加载或配置不正确', {

                type: captchaConfig.type,

                hasGoogle: !!window.grecaptcha,

                hasTurnstile: !!window.turnstile

              });

            }

          }, 300);
        }

      };



      renderCaptcha();

    };



    const closeCaptchaModal = () => {

      isClosingModal.value = true;



      setTimeout(() => {

        showCaptchaModal.value = false;

        isClosingModal.value = false;



        setTimeout(() => {

          const recaptchaContainer = document.getElementById('modal-recaptcha');

          if (recaptchaContainer) {

            recaptchaContainer.innerHTML = '';

          }

          isGoogleModalRecaptchaRendered = false;

        }, 300);

      }, 300);

    };



    const handleCaptchaModalResponse = (response) => {



      if (response && typeof response === 'string' && response.trim().length > 0) {

        captchaModalResponse.value = response;



        setTimeout(() => {

          closeCaptchaModal();

          sendVerificationCodeWithCaptcha(response);

        }, 300);
      } else {

      }

    };



    const sendVerificationCodeWithCaptcha = async (captchaData) => {

      try {

        loading.value = true;



        const sendData = {

          email: formData.email,

          isForgetPassword: true

        };



        if (captchaData) {

          applyCaptchaToken(sendData, config, captchaData);

        }



        const response = await sendEmailVerify(sendData);



        if (response && response.data === true) {

          startCooldown();

          showToast(response.message || t('auth.codeSent'), 'success');



          if (AUTH_CONFIG.verificationCode && AUTH_CONFIG.verificationCode.showCheckSpamTip) {

            const delay = AUTH_CONFIG.verificationCode.checkSpamTipDelay || 1000;

            setTimeout(() => {

              showToast(t('auth.checkSpam'), 'info');

            }, delay);

          }

        } else {

          throw new Error(response.message || t('auth.sendCodeFailed'));

        }

      } catch (error) {

        showToast(error.response?.message || error.message || t('auth.sendCodeFailed'), 'error');

      } finally {

        loading.value = false;

      }

    };



    const sendVerificationCode = async () => {

      errors.email = '';



      if (!formData.email) {

        errors.email = t('auth.emailRequired');

        return;

      }



      if (!isValidEmail(formData.email)) {

        errors.email = t('auth.emailInvalid');

        return;

      }



      if (config.is_recaptcha === 1 && captchaConfig.siteKey) {

        const captchaSuccessElement = document.querySelector('.cloudflare-success-message') ||

                                     document.querySelector('.recaptcha-success');

        const isCaptchaVerified = !!captchaResponse.value ||

                                  (captchaSuccessElement && captchaSuccessElement.style.display !== 'none');



        if (isCaptchaVerified) {

          const captchaData = captchaResponse.value ||

                            document.querySelector('[name="g-recaptcha-response"]')?.value ||

                            document.querySelector('[name="cf-turnstile-response"]')?.value;

          sendVerificationCodeWithCaptcha(captchaData);

        } else {

          showCaptchaModalDialog();

        }

      } else {

        sendVerificationCodeWithCaptcha();

      }

    };



    const startCooldown = () => {

      cooldown.value = 60;

      const timer = setInterval(() => {

        cooldown.value--;

        if (cooldown.value <= 0) {

          clearInterval(timer);

        }

      }, 1000);

    };



    const handleSubmit = async () => {

      errors.email = '';

      errors.verificationCode = '';

      errors.newPassword = '';

      errors.confirmPassword = '';



      let isValid = true;



      if (!formData.email) {

        errors.email = t('auth.emailRequired');

        isValid = false;

      } else if (!isValidEmail(formData.email)) {

        errors.email = t('auth.emailInvalid');

        isValid = false;

      }



      if (!formData.verificationCode) {

        errors.verificationCode = t('auth.codeRequired');

        isValid = false;

      }



      if (!formData.newPassword) {

        errors.newPassword = t('auth.passwordRequired');

        isValid = false;

      } else if (formData.newPassword.length < 8) {

        errors.newPassword = t('auth.passwordTooShort');

        isValid = false;

      }



      if (!formData.confirmPassword) {

        errors.confirmPassword = t('auth.confirmPasswordRequired');

        isValid = false;

      } else if (formData.newPassword !== formData.confirmPassword) {

        errors.confirmPassword = t('auth.passwordsDoNotMatch');

        isValid = false;

      }



      if (!isValid) return;



      try {

        loading.value = true;



        const resetData = {

          email: formData.email,

          password: formData.newPassword,

          email_code: parseInt(formData.verificationCode)

        };



        if (config.is_recaptcha === 1) {

          if (captchaResponse.value) {

            applyCaptchaToken(resetData, config, captchaResponse.value);

          } else {

            const captchaElement = document.querySelector('[name="g-recaptcha-response"]') ||

                                  document.querySelector('[name="cf-turnstile-response"]');

            if (captchaElement && captchaElement.value) {

              applyCaptchaToken(resetData, config, captchaElement.value);

            }

          }

        }



        const response = await resetPassword(resetData);



        if (response.data === true) {

          showToast(response.message || t('auth.passwordResetSuccess'), 'success');



          router.push('/login');

        } else {

          throw new Error(response.message || t('auth.passwordResetFailed'));

        }

      } catch (error) {

        showToast(error.response?.message || error.message || t('auth.passwordResetFailed'), 'error');

      } finally {

        loading.value = false;

      }

    };



    onMounted(() => {





      fetchWebsiteConfig();



      window.addEventListener('focus', () => {

        if (configLoaded.value && config.is_recaptcha === 1) {

          loadCaptchaScript();

        }

      });



      const urlParams = new URLSearchParams(window.location.search);

      const isJustLoggedOut = urlParams.get('logout') === 'true';



      if (isJustLoggedOut) {

        showToast(t('auth.logoutSuccess'), 'success');



        if (window.history && window.history.replaceState) {

          const newUrl = window.location.href.replace('?logout=true', '').replace('&logout=true', '');

          window.history.replaceState({}, document.title, newUrl);

        }



        return;

      }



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

      }

    });



    onActivated(() => {

      if (configLoaded.value && config.is_recaptcha === 1 && captchaConfig.type === 'cloudflare') {


        loadCaptchaScript().then(() => {

          if (window.turnstile && window.turnstile.reset) {

            try {

              window.turnstile.reset();

            } catch (e) {




              const container = document.getElementById('modal-turnstile');

              if (container && window.turnstile.render) {

                container.innerHTML = '';



                window.turnstile.render('#modal-turnstile', {

                  'sitekey': captchaConfig.siteKey,

                  'callback': function(token) {

                    if (window._forgotPasswordInstance) {

                      window._forgotPasswordInstance.handleCaptchaModalResponse(token);

                    }

                  },

                  'theme': 'dark',

                  'retry-interval': 3000

                });

              }

            }

          }

        });

      }

    });



    onBeforeUnmount(() => {

      isGoogleModalRecaptchaRendered = false;



      if (window.turnstile && window.turnstile.reset) {

        try {

          window.turnstile.reset();

        } catch (e) {


        }

      }



      const turnstileContainer = document.getElementById('modal-turnstile');

      if (turnstileContainer) {

        turnstileContainer.innerHTML = '';

      }



      captchaResponse.value = '';

      captchaModalResponse.value = '';



      window.captchaScriptLoaded = undefined;

      window.onCaptchaForgotPasswordVerified = undefined;

      window.onCaptchaForgotPasswordModalVerified = undefined;



      window._forgotPasswordInstance = null;

    });



    return {

      formData,

      errors,

      loading,

      cooldown,

      sendVerificationCode,

      handleSubmit,

      isValidEmail,

      showPassword,

      showConfirmPassword,



      config,

      captchaConfig,

      showCaptchaModal,

      closeCaptchaModal,

      handleCaptchaModalResponse,

      isClosingModal,

      showAuthPopup,

      authPopupConfig,

      handleAuthPopupClose

    };

  }

};

</script>
