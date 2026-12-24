<template>
  <AuthShell>
    <div class="access-card" v-if="configLoading">
      <div class="loading-container">
        <div class="loading-spinner"></div>
        <p class="">{{ $t('common.loading') }}</p>
      </div>
    </div>
    <div class="access-card" v-else>
      <div class="auth-header">
        <h1 class="auth-title">{{ $t('auth.registerTitle') }}</h1>
        <p class="auth-subtitle">{{ config.app_description || $t('auth.registerSubtitle') }}</p>
      </div>
      <form class="auth-form" @submit.prevent="handleRegister">
        <div class="form-group">
          <label :for="config.email_whitelist_suffix?.length ? 'emailPrefix' : 'email'" class="form-label">{{ $t('common.email') }} <span class="required">*</span></label>
          <!-- 有邮箱白名单的情况 -->
          <div class="input-with-suffix" v-if="config.email_whitelist_suffix && config.email_whitelist_suffix.length > 0">
            <div class="input-with-icon email-prefix">
              <IconMail class="input-icon" />
              <input
                type="text"
                id="emailPrefix" autocapitalize="none" spellcheck="false"
                class="form-control"
                v-model="emailPrefix"
                :placeholder="$t('auth.emailPrefixPlaceholder')"
                @input="handleEmailPrefixChange"
                :disabled="codeSent"
                required
              />
            </div>
            <div class="email-suffix-separator">@</div>
            <select class="email-suffix" :value="selectedSuffix" :disabled="codeSent"
              :aria-label="$t('common.email') + ' @'" @change="selectSuffix($event.target.value)">
              <option v-for="suffix in config.email_whitelist_suffix" :key="suffix" :value="suffix">
                {{ suffix }}
              </option>
            </select>
          </div>
          <!-- 无邮箱白名单的情况 -->
          <div class="input-with-icon" v-else>
            <IconMail class="input-icon" />
            <input
              type="email" autocapitalize="none" spellcheck="false"
              id="email" autocomplete="email"
              class="form-control"
              v-model="formData.email"
              :placeholder="$t('auth.emailPlaceholder')"
              :disabled="codeSent"
              required
            />
          </div>
          <span v-if="errors.email" class="error-message">{{ errors.email }}</span>
        </div>
        <!-- 验证码输入框 (仅当is_email_verify为1时显示) -->
        <div class="form-group" v-if="config.is_email_verify === 1">
          <label for="verificationCode" class="form-label">{{ $t('common.verificationCode') }} <span class="required">*</span></label>
          <div class="input-with-button">
            <div class="input-with-icon verification-input" :data-placeholder="$t('auth.codePlaceholder')">
              <IconCode class="input-icon" />
              <input
                type="text"
                id="verificationCode" size="1" autocomplete="one-time-code"
                class="form-control"
                v-model="formData.verificationCode"
                :placeholder="$t('auth.codePlaceholder')"
                required
              />
            </div>
            <button
              type="button"
              class="send-code-btn" :class="{ cooling: cooldown > 0 }"
              @click="sendVerificationCode"
              :disabled="!isValidEmail(formData.email) || cooldown > 0 || loading"
            >
              <IconSend class="icon-left" />
              <span>{{ $t('common.sendCode') }}</span>
              <span v-if="cooldown > 0" class="countdown">{{ cooldown }}s</span>
            </button>
          </div>
          <span v-if="errors.verificationCode" class="error-message">{{ errors.verificationCode }}</span>
        </div>
        <div class="form-group">
          <label for="password" class="form-label">{{ $t('common.password') }} <span class="required">*</span></label>
          <div class="input-with-icon">
            <IconLock class="input-icon" />
            <input
              :type="showPassword ? 'text' : 'password'"
              id="password" autocomplete="new-password"
              class="form-control"
              v-model="formData.password"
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
          <span v-if="errors.password" class="error-message">{{ errors.password }}</span>
        </div>
        <div class="form-group">
          <label for="confirmPassword" class="form-label">{{ $t('common.confirmPassword') }} <span class="required">*</span></label>
          <div class="input-with-icon">
            <IconLock class="input-icon" />
            <input
              :type="showConfirmPassword ? 'text' : 'password'"
              id="confirmPassword" autocomplete="new-password"
              class="form-control"
              v-model="formData.confirmPassword"
              :placeholder="$t('auth.confirmPasswordPlaceholder')"
              required
            />
            <button type="button" class="password-toggle" :aria-pressed="showConfirmPassword"
              :aria-label="$t('common.confirmPassword')"
              @click="showConfirmPassword = !showConfirmPassword">
              <IconEye v-if="!showConfirmPassword" />
              <IconEyeOff v-else />
            </button>
          </div>
          <span v-if="errors.confirmPassword" class="error-message">{{ errors.confirmPassword }}</span>
        </div>
        <!-- 邀请码输入框 (显示在所有情况下，但根据is_invite_force决定是否必填) -->
        <div class="form-group">
          <label for="inviteCode" class="form-label">
            {{ $t('auth.inviteCode') }}
            <span class="required" v-if="config.is_invite_force === 1">*</span>
            <span class="optional" v-else>{{ $t('common.optional') }}</span>
          </label>
          <div class="input-with-icon">
            <IconTicket class="input-icon" />
            <input
              type="text"
              id="inviteCode"
              class="form-control"
              v-model="formData.inviteCode"
              :placeholder="$t('auth.inviteCodePlaceholder')"
              :required="config.is_invite_force === 1"
              :disabled="inviteCodeFromUrl"
              :readonly="inviteCodeFromUrl"
            />
          </div>
          <span v-if="errors.inviteCode" class="error-message">{{ errors.inviteCode }}</span>
        </div>
        <!-- 验证码组件 -->
        <div class="form-group" v-if="config.is_recaptcha === 1">
          <label class="form-label">{{ $t('auth.captcha') }} <span class="required">*</span></label>
          <div class="captcha-container">
            <!-- Google reCAPTCHA -->
            <div v-if="captchaConfig.type === 'google'" class="google-captcha" @click.stop>
              <div id="form-recaptcha"></div>
            </div>
            <!-- Cloudflare Turnstile -->
            <div v-else-if="captchaConfig.type === 'cloudflare'" class="cloudflare-captcha" @click.stop>
              <div id="form-turnstile"></div>
            </div>
          </div>
        </div>
        <div class="form-group agreement-checkbox">
          <label class="checkbox-container">
            <input type="checkbox" v-model="formData.agreeTerms" />
            <span class="checkbox-label">
              {{ $t('auth.agreeToTerms') }}
              <a :href="config.tos_url || '#'" target="_blank" class="">{{ $t('auth.termsOfService') }}</a>
              <span class="required">*</span>
            </span>
          </label>
          <span v-if="errors.agreeTerms" class="error-message">{{ errors.agreeTerms }}</span>
        </div>
        <div class="form-group">
          <button
            type="submit"
            class="btn btn-primary btn-block"
            :disabled="loading || !formData.agreeTerms"
          >
            <span v-if="loading" class="loading-wrapper">
              <span class="">{{ $t('common.loading') }}</span>
            </span>
            <span v-else class="">
              {{ $t('auth.createAccount') }}
              <IconArrowRight class="icon-right" />
            </span>
          </button>
        </div>
      </form>
      <div class="auth-footer">
        <div class="auth-divider">
          <span class="auth-divider-text">{{ $t('auth.alreadyHaveAccount') }}</span>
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
          <div v-if="captchaConfig.type === 'google'" class="google-captcha">
            <div id="modal-recaptcha"></div>
          </div>
          <!-- Cloudflare Turnstile -->
          <div v-else-if="captchaConfig.type === 'cloudflare'" class="cloudflare-captcha">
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

import { reactive, ref, onMounted, onBeforeUnmount, computed, getCurrentInstance, onActivated } from 'vue';

import { useRouter } from 'vue-router';

import { useI18n } from 'vue-i18n';

import { useToast } from '@/composables/useToast';

import AuthShell from './AuthShell.vue';

import { isValidEmail } from '@/utils/validators';

import IconMail from '@/components/icons/IconMail.vue';

import IconCode from '@/components/icons/IconCode.vue';

import IconLock from '@/components/icons/IconLock.vue';

import IconTicket from '@/components/icons/IconTicket.vue';

import IconSend from '@/components/icons/IconSend.vue';

import IconArrowRight from '@/components/icons/IconArrowRight.vue';

import IconEye from '@/components/icons/IconEye.vue';

import IconEyeOff from '@/components/icons/IconEyeOff.vue';

import { register, checkLoginStatus, getWebsiteConfig, sendEmailVerify } from '@/api/auth';



import DomainAuthAlert from '@/components/common/DomainAuthAlert.vue';

import { CAPTCHA_CONFIG, AUTH_CONFIG } from '@/utils/baseConfig';

import AuthPopup from '@/components/auth/AuthPopup.vue';

import { shouldShowAuthPopup } from '@/utils/authPopupState';

import { buildRegisterPayload } from '../composables/registerValidation';
import { applyCaptchaToken } from '@/utils/captcha';

window.onCaptchaVerified = function(response) {

  if (window._registerInstance) {

    window._registerInstance.handleCaptchaResponse(response);

  }

};



window.onCaptchaModalVerified = function(response) {

  if (window._registerInstance) {

    window._registerInstance.handleCaptchaModalResponse(response);

  }

};



let isGoogleRecaptchaRendered = false;



export default {

  name: 'RegisterView',

  components: {

    AuthShell,

    IconMail,

    IconCode,

    IconLock,

    IconTicket,

    IconSend,

    IconArrowRight,

    IconEye,

    IconEyeOff,

    DomainAuthAlert,

    AuthPopup

  },

  setup() {

    const { t } = useI18n();

    const router = useRouter();

    const { showToast } = useToast();

    const loading = ref(false);

    const configLoading = ref(false);

    const codeSent = ref(false);

    const cooldown = ref(0);

    const inviteCodeFromUrl = ref(false);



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

      tos_url: '',

      is_email_verify: 0,

      is_invite_force: 0,

      email_whitelist_suffix: [],

      is_recaptcha: 0,

      recaptcha_site_key: '',

      app_description: '',

      app_url: ''

    });



    const captchaConfig = reactive({

      type: CAPTCHA_CONFIG.captchaType,

      siteKey: '',

      verifyUrl: CAPTCHA_CONFIG[CAPTCHA_CONFIG.captchaType]?.verifyUrl || ''

    });



    const captchaResponse = ref('');

    const app = getCurrentInstance();



    if (app && app.proxy) {

      window._registerInstance = {

        handleCaptchaResponse: (response) => {

          captchaResponse.value = response;

        },

        handleCaptchaModalResponse: (response) => {



          if (response && typeof response === 'string' && response.trim().length > 0) {

            captchaModalResponse.value = response;



            setTimeout(() => {

              closeCaptchaModal();

              sendVerificationCodeWithCaptcha(response);

            }, 100);

          }

        }

      };

    }



    const emailPrefix = ref('');

    const selectedSuffix = ref('');



    const formData = reactive({

      email: '',

      verificationCode: '',

      password: '',

      confirmPassword: '',

      inviteCode: '',

      agreeTerms: AUTH_CONFIG.autoAgreeTerms

    });



    const errors = reactive({

      email: '',

      verificationCode: '',

      password: '',

      confirmPassword: '',

      inviteCode: '',

      agreeTerms: ''

    });



    const showPassword = ref(false);

    const showConfirmPassword = ref(false);



    const needCaptchaForEmailVerify = computed(() => {

      return config.is_recaptcha === 1;

    });



    const fetchWebsiteConfig = async () => {

      try {

        if(window.EZ_CONFIG.API_CONFIG.showCheckBackend) {
          configLoading.value = true;
        }

        const response = await getWebsiteConfig();

        if (response && response.data) {

          Object.assign(config, response.data);



          if (Array.isArray(config.email_whitelist_suffix) && config.email_whitelist_suffix.length > 0) {

            selectedSuffix.value = config.email_whitelist_suffix[0];

          }



          if (config.is_recaptcha === 1) {

            if (config.captcha_type === 'turnstile') {
              captchaConfig.type = 'cloudflare';
            } else if (config.captcha_type === 'recaptcha') {
              captchaConfig.type = 'google';
            }

            captchaConfig.siteKey = captchaConfig.type === 'cloudflare'
              ? (config.turnstile_site_key || config.recaptcha_site_key)
              : config.recaptcha_site_key;

          }

        }

      } catch (error) {

        showToast(t('messages.configLoadFailed'), 'error');

      } finally {

        configLoading.value = false;

      }

    };



    const selectSuffix = (suffix) => {

      selectedSuffix.value = suffix;

      updateEmail();

    };



    const updateEmail = () => {

      if (emailPrefix.value && selectedSuffix.value) {

        formData.email = `${emailPrefix.value}@${selectedSuffix.value}`;

      } else {

        formData.email = emailPrefix.value;

      }

    };



    const handleEmailPrefixChange = () => {

      updateEmail();

    };



    const showCaptchaModalDialog = () => {

      showCaptchaModal.value = true;

      captchaModalResponse.value = '';



      const renderModalCaptcha = async () => {

        setTimeout(() => {

          if (captchaConfig.type === 'google' && window.grecaptcha) {

            const container = document.getElementById('modal-recaptcha');

            if (container) {

              container.innerHTML = '';



              window.grecaptcha.render('modal-recaptcha', {

                'sitekey': captchaConfig.siteKey,

                'callback': 'onCaptchaModalVerified',

                'theme': 'dark'

              });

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

                    if (window._registerInstance) {

                      window._registerInstance.handleCaptchaModalResponse(token);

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
      };



      renderModalCaptcha();

    };



    const closeCaptchaModal = () => {

      isClosingModal.value = true;



      setTimeout(() => {

        showCaptchaModal.value = false;

        isClosingModal.value = false;

      }, 300);

    };



    const sendVerificationCodeWithCaptcha = async (captchaData) => {

      try {

        loading.value = true;



        const sendData = {

          email: formData.email,

          isForgetPassword: false

        };



        if (captchaData) {

          applyCaptchaToken(sendData, config, captchaData);

        }



        const response = await sendEmailVerify(sendData);



        if (response && response.data === true) {

          codeSent.value = true;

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

        showCaptchaModalDialog();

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



    const validateForm = () => {

      let isValid = true;



      errors.email = '';

      errors.verificationCode = '';

      errors.password = '';

      errors.confirmPassword = '';

      errors.inviteCode = '';

      errors.agreeTerms = '';



      if (config.is_email_verify !== 1) {

        formData.verificationCode = '';

      }



      if (!formData.email) {

        errors.email = t('auth.emailRequired');

        isValid = false;

      } else if (!isValidEmail(formData.email)) {

        errors.email = t('auth.emailInvalid');

        isValid = false;

      }



      if (config.is_email_verify === 1) {

        if (!formData.verificationCode) {

          errors.verificationCode = t('auth.codeRequired');

          isValid = false;

        }

      }



      if (!formData.password) {

        errors.password = t('auth.passwordRequired');

        isValid = false;

      } else if (formData.password.length < 8) {

        errors.password = t('auth.passwordTooShort');

        isValid = false;

      }



      if (!formData.confirmPassword) {

        errors.confirmPassword = t('auth.confirmPasswordRequired');

        isValid = false;

      } else if (formData.password !== formData.confirmPassword) {

        errors.confirmPassword = t('auth.passwordsDoNotMatch');

        isValid = false;

      }



      if (config.is_invite_force === 1 && !formData.inviteCode) {

        errors.inviteCode = t('auth.inviteCodeRequired');

        isValid = false;

      }



      if (!formData.agreeTerms) {

        errors.agreeTerms = t('auth.mustAgreeToTerms');

        isValid = false;

      }



      if (config.is_recaptcha === 1) {

        const formCaptchaElement = document.querySelector('[name="g-recaptcha-response"]') ||

                                 document.querySelector('[name="cf-turnstile-response"]');



        const isCaptchaVerified = !!formCaptchaElement?.value || !!captchaResponse.value;



        if (!isCaptchaVerified) {

          showToast(t('auth.captchaRequired'), 'error');

          isValid = false;

        }

      }



      return isValid;

    };



    const handleRegister = async () => {

      if (!validateForm()) return;



      try {

        loading.value = true;



        const formCaptchaElement = document.querySelector('[name="g-recaptcha-response"]') ||
                                 document.querySelector('[name="cf-turnstile-response"]');
        const registerData = buildRegisterPayload({
          formData,
          config,
          captchaResponse: formCaptchaElement?.value || captchaResponse.value
        });



        const response = await register(registerData);



        showToast(response.message || t('auth.registerSuccess'), 'success');



        setTimeout(() => {

          router.push('/dashboard');

        }, 300);

      } catch (error) {

        showToast(error.response?.message || error.message || t('auth.registerFailed'), 'error');

        if (window.grecaptcha) {

          window.grecaptcha.reset();

        }

      } finally {

        loading.value = false;

      }

    };



    onMounted(() => {




      const urlParams = new URLSearchParams(window.location.search);

      const hashParams = new URLSearchParams(window.location.hash.replace('#', '?'));



      if (urlParams.has('logout') === true || hashParams.has('logout') === true) {

        showToast(t('auth.logoutSuccess'), 'success');



        if (window.history && window.history.replaceState) {

          const newUrl = window.location.href.replace('?logout=true', '').replace('&logout=true', '');

          window.history.replaceState({}, document.title, newUrl);

        }



        fetchWebsiteConfig();

        return;

      }



      try {

        if (window._isLoggingOut === true) {

          fetchWebsiteConfig();

          return;

        }



        const loginStatus = checkLoginStatus();



        if (loginStatus) {

          showToast(t('auth.alreadyLoggedIn'), 'info');

          setTimeout(() => {

            router.push('/dashboard');

          }, 500);

          return;

        }



        if (urlParams.has('code')) {

          formData.inviteCode = urlParams.get('code');

          inviteCodeFromUrl.value = true;

        } else if (hashParams.has('code')) {

          formData.inviteCode = hashParams.get('code');

          inviteCodeFromUrl.value = true;

        } else {

          const fullUrl = window.location.href;

          const codeMatch = fullUrl.match(/[?&]code=([^&]+)/);

          if (codeMatch && codeMatch[1]) {

            formData.inviteCode = codeMatch[1];

            inviteCodeFromUrl.value = true;

          }

        }

      } catch (error) {

      }



      fetchWebsiteConfig().then(() => {

        if (config.is_recaptcha === 1) {

          loadCaptchaScript();

        }



        showAuthPopup.value = shouldShowAuthPopup(AUTH_CONFIG.popup);

      });





      window.addEventListener('focus', () => {

        if (config.is_recaptcha === 1) {

          setTimeout(() => {

            renderFormCaptcha();

          }, 300);

        }

      });

    });



    onActivated(() => {

      if (config.is_recaptcha === 1 && captchaConfig.type === 'cloudflare' && captchaConfig.siteKey) {


        loadCaptchaScript().then(() => {

          if (window.turnstile && window.turnstile.reset) {

            try {

              window.turnstile.reset();



              const formContainer = document.getElementById('form-turnstile');

              if (formContainer && window.turnstile.render) {

                formContainer.innerHTML = '';



                window.turnstile.render('#form-turnstile', {

                  'sitekey': captchaConfig.siteKey,

                  'callback': function(token) {

                    if (window._registerInstance) {

                      window._registerInstance.handleCaptchaResponse(token);

                    }

                  },

                  'theme': 'dark',

                  'retry': 'auto',
                  'retry-interval': 5000,
                  'refresh-expired': 'manual',
                  'tabindex': 0,
                  'execution': 'render'
                });

              }

            } catch (e) {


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

          }

        });

      }

    });



    onBeforeUnmount(() => {



      isGoogleRecaptchaRendered = false;



      if (window.turnstile && window.turnstile.reset) {

        try {

          window.turnstile.reset();

        } catch (e) {


        }

      }



      const formTurnstileContainer = document.getElementById('form-turnstile');

      if (formTurnstileContainer) {

        formTurnstileContainer.innerHTML = '';

      }



      const modalTurnstileContainer = document.getElementById('modal-turnstile');

      if (modalTurnstileContainer) {

        modalTurnstileContainer.innerHTML = '';

      }



      captchaResponse.value = '';

      captchaModalResponse.value = '';



      window.captchaScriptLoaded = undefined;

      window.onCaptchaVerified = undefined;

      window.onCaptchaModalVerified = undefined;



      window._registerInstance = null;

    });



    const handleCaptchaResponse = (response) => {

      captchaResponse.value = response;

    };



    const handleCaptchaModalResponse = (response) => {



      if (response && typeof response === 'string' && response.trim().length > 0) {

        captchaModalResponse.value = response;



        setTimeout(() => {

          closeCaptchaModal();

          sendVerificationCodeWithCaptcha(response);

        }, 100);

      }

    };



    const renderFormCaptcha = () => {

      if (config.is_recaptcha !== 1 || !captchaConfig.siteKey) {

        return;

      }



      setTimeout(() => {

        if (captchaConfig.type === 'google' && window.grecaptcha) {

          const container = document.getElementById('form-recaptcha');

          if (container && !isGoogleRecaptchaRendered) {

            container.innerHTML = '';



            try {

              window.grecaptcha.render('form-recaptcha', {

                'sitekey': captchaConfig.siteKey,

                'callback': function(token) {

                  if (window._registerInstance) {

                    window._registerInstance.handleCaptchaResponse(token);

                  }

                },

                'theme': 'dark'

              });

              isGoogleRecaptchaRendered = true;

            } catch (error) {

              console.error('Google reCAPTCHA渲染错误:', error);

              if (error.toString().includes('has already been rendered')) {

                isGoogleRecaptchaRendered = true;

              } else {

                isGoogleRecaptchaRendered = false;

              }

            }

          }

        } else if (captchaConfig.type === 'cloudflare' && window.turnstile) {

          const container = document.getElementById('form-turnstile');

          if (container) {

            container.innerHTML = '';



            try {

              window.turnstile.render('#form-turnstile', {

                'sitekey': captchaConfig.siteKey,

                'callback': function(token) {

                  if (window._registerInstance) {

                    window._registerInstance.handleCaptchaResponse(token);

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

              console.error('表单验证码渲染错误:', error);

            }

          }

        }

      }, 500);
    };



    const loadCaptchaScript = () => {

      return new Promise((resolve) => {

        if (config.is_recaptcha !== 1 || !captchaConfig.siteKey) {

          resolve();

          return;

        }



        if (window.turnstile && captchaConfig.type === 'cloudflare') {




          try {

            if (window.turnstile.reset) {

              window.turnstile.reset();

            }



            const formContainer = document.getElementById('form-turnstile');

            if (formContainer) {

              formContainer.innerHTML = '';



              setTimeout(() => {

                window.turnstile.render('#form-turnstile', {

                  'sitekey': captchaConfig.siteKey,

                  'callback': 'onCaptchaVerified',

                  'theme': 'dark',

                  'refresh-expired': 'auto'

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

          const recaptchaContainer = document.getElementById('form-recaptcha');

          if (recaptchaContainer) {

            recaptchaContainer.innerHTML = '';

          }



          const turnstileContainer = document.getElementById('form-turnstile');

          if (turnstileContainer) {

            turnstileContainer.innerHTML = '';

          }



          const modalRecaptchaContainer = document.getElementById('modal-recaptcha');

          if (modalRecaptchaContainer) {

            modalRecaptchaContainer.innerHTML = '';

          }



          const modalTurnstileContainer = document.getElementById('modal-turnstile');

          if (modalTurnstileContainer) {

            modalTurnstileContainer.innerHTML = '';

          }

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


            renderFormCaptcha();

            setTimeout(() => {

              resolve();

            }, 100);

          };



          document.head.appendChild(script);

        } else {

          renderFormCaptcha();

          resolve();

        }

      });

    };



    return {

      formData,

      errors,

      loading,

      configLoading,

      codeSent,

      cooldown,

      sendVerificationCode,

      handleRegister,

      isValidEmail,

      showPassword,

      showConfirmPassword,

      config,

      emailPrefix,

      selectedSuffix,

      selectSuffix,

      handleEmailPrefixChange,

      inviteCodeFromUrl,



      captchaConfig,

      handleCaptchaResponse,

      showCaptchaModal,

      closeCaptchaModal,

      handleCaptchaModalResponse,

      needCaptchaForEmailVerify,

      isClosingModal,

      renderFormCaptcha,

      showAuthPopup,

      authPopupConfig,

      handleAuthPopupClose

    };

  }

};

</script>
