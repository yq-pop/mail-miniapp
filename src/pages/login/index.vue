<template>
  <view :class="['login-page', themeClass, 'tpl-' + loginTemplate]" :style="bgStyle">
    <view class="login-backdrop" />

    <view class="login-shell">
      <view class="brand-row">
        <view class="brand-badge">✉</view>
        <view class="brand-info">
          <text class="brand-title">{{ settingStore.settings.title || 'ZF Mail' }}</text>
          <text class="brand-sub">{{ brandSubtitle }}</text>
        </view>
        <view class="lang-toggle" @tap="toggleLang">
          <text>{{ settingStore.lang === 'zh' ? 'EN' : '中文' }}</text>
        </view>
      </view>

      <view class="auth-card">
        <view class="card-heading">
          <text class="card-title">{{ mode === 'login' ? $t('loginBtn') : $t('regBtn') }}</text>
          <text class="card-desc">{{ mode === 'login' ? $t('loginTitle') : $t('regTitle') }}</text>
        </view>

        <view v-if="settingStore.settings.register === 0" class="mode-tabs">
          <view class="mode-tab" :class="{ active: mode === 'login' }" @tap="mode = 'login'">
            {{ $t('loginBtn') }}
          </view>
          <view class="mode-tab" :class="{ active: mode === 'register' }" @tap="mode = 'register'">
            {{ $t('regBtn') }}
          </view>
        </view>

        <!-- 登录表单 -->
        <view v-if="mode === 'login'" class="form-col">
          <view class="field">
            <text class="field-label">{{ $t('emailAccount') }}</text>
            <view class="email-group">
              <input
                v-model="loginForm.email"
                class="email-input"
                type="text"
                :placeholder="$t('emailAccount')"
                confirm-type="next"
              />
              <picker
                v-if="showLoginSuffix"
                :range="domainList"
                :value="suffixIndex"
                @change="onSuffixChange"
              >
                <view class="suffix-chip">
                  <text class="suffix-text">{{ suffix }}</text>
                  <text class="suffix-arrow">▾</text>
                </view>
              </picker>
            </view>
          </view>

          <view class="field">
            <text class="field-label">{{ $t('password') }}</text>
            <view class="pwd-group">
              <input
                v-model="loginForm.password"
                class="email-input"
                :password="!showPwd"
                :placeholder="$t('password')"
                confirm-type="done"
                @confirm="submitLogin"
              />
              <text class="pwd-eye" @tap="showPwd = !showPwd">{{ showPwd ? '隐藏' : '显示' }}</text>
            </view>
          </view>

          <view v-if="needLoginTurnstile" class="turnstile-warn">
            <text>当前站点启用了 Cloudflare Turnstile 人机验证。小程序环境无法加载浏览器 Turnstile，请在系统设置关闭登录验证或在网页端获取会话。</text>
          </view>

          <button class="submit-btn" :loading="loading" :disabled="loading" @tap="submitLogin">
            {{ $t('loginBtn') }}
          </button>

          <!-- H5 环境保留 OAuth2 快捷登录 -->
          <!-- #ifdef H5 -->
          <view v-if="oauthProviders.length" class="oauth-section">
            <view class="divider-row">
              <view class="divider-line" />
              <text class="divider-text">{{ $t('orDivider') }}</text>
              <view class="divider-line" />
            </view>
            <view class="oauth-grid">
              <view
                v-for="p in oauthProviders"
                :key="p.key"
                class="oauth-btn"
                @tap="startOAuth(p.key)"
              >
                <text>{{ p.label }}</text>
              </view>
            </view>
          </view>
          <!-- #endif -->
        </view>

        <!-- 注册表单 -->
        <view v-else class="form-col">
          <view class="field">
            <text class="field-label">{{ $t('emailAccount') }}</text>
            <view class="email-group">
              <input
                v-model="regForm.email"
                class="email-input"
                type="text"
                :placeholder="$t('emailAccount')"
              />
              <picker
                v-if="!hideLoginDomain"
                :range="domainList"
                :value="suffixIndex"
                @change="onSuffixChange"
              >
                <view class="suffix-chip">
                  <text class="suffix-text">{{ suffix }}</text>
                  <text class="suffix-arrow">▾</text>
                </view>
              </picker>
            </view>
          </view>

          <view class="field">
            <text class="field-label">{{ $t('password') }}</text>
            <input
              v-model="regForm.password"
              class="xi-input"
              :password="!showPwd"
              :placeholder="$t('password')"
            />
          </view>

          <view class="field">
            <text class="field-label">{{ $t('confirmPassword') }}</text>
            <input
              v-model="regForm.confirmPassword"
              class="xi-input"
              :password="!showPwd"
              :placeholder="$t('confirmPassword')"
            />
          </view>

          <view v-if="settingStore.settings.regKey === 0 || settingStore.settings.regKey === 2" class="field">
            <text class="field-label">
              {{ settingStore.settings.regKey === 0 ? $t('regKey') : $t('regKeyOptional') }}
            </text>
            <input
              v-model="regForm.code"
              class="xi-input"
              type="text"
              :placeholder="settingStore.settings.regKey === 0 ? $t('regKey') : $t('regKeyOptional')"
            />
          </view>

          <button class="submit-btn" :loading="loading" :disabled="loading" @tap="submitRegister">
            {{ $t('regBtn') }}
          </button>
        </view>
      </view>

      <!-- 服务器地址切换入口（方便私有化部署与开发联调） -->
      <view class="server-row" @tap="openServerModal">
        <text class="server-label">API 节点：{{ currentApiOrigin }}</text>
        <text class="server-edit">切换</text>
      </view>
    </view>

    <!-- 切换服务器节点弹窗 -->
    <view v-if="showServerModal" class="xi-modal-mask" @tap="showServerModal = false">
      <view class="xi-modal-card" @tap.stop>
        <view class="xi-modal-header">
          <text>配置 Cloudflare Worker 地址</text>
          <text @tap="showServerModal = false">✕</text>
        </view>
        <view class="xi-modal-body">
          <text class="modal-tip">留空将使用默认节点（https://mail.popyq.com），微信小程序须确保该域名已配置为合法 request/socket 域名。</text>
          <input v-model="serverInput" class="xi-input" placeholder="https://mail.popyq.com" />
        </view>
        <view class="xi-modal-footer">
          <view class="xi-btn xi-btn-sm" @tap="showServerModal = false">{{ $t('cancel') }}</view>
          <view class="xi-btn xi-btn-primary xi-btn-sm" @tap="saveServerOrigin">{{ $t('save') }}</view>
        </view>
      </view>
    </view>

    <!-- OAuth 绑定邮箱弹窗（H5 回调） -->
    <view v-if="showBindModal" class="xi-modal-mask">
      <view class="xi-modal-card">
        <view class="xi-modal-header">
          <text>注册绑定邮箱</text>
          <text @tap="showBindModal = false">✕</text>
        </view>
        <view class="xi-modal-body form-col">
          <view class="email-group">
            <input v-model="bindForm.email" class="email-input" :placeholder="$t('emailAccount')" />
            <picker v-if="!hideLoginDomain" :range="domainList" :value="suffixIndex" @change="onSuffixChange">
              <view class="suffix-chip">
                <text>{{ suffix }}</text>
              </view>
            </picker>
          </view>
          <input
            v-if="settingStore.settings.regKey === 0 || settingStore.settings.regKey === 2"
            v-model="bindForm.code"
            class="xi-input"
            :placeholder="settingStore.settings.regKey === 0 ? $t('regKey') : $t('regKeyOptional')"
          />
        </view>
        <view class="xi-modal-footer">
          <view class="xi-btn xi-btn-sm" @tap="showBindModal = false">{{ $t('cancel') }}</view>
          <view class="xi-btn xi-btn-primary xi-btn-sm" @tap="submitOAuthBind">绑定</view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { useI18n } from 'vue-i18n'
import {
  login,
  register,
  oauthLinuxDoLogin,
  oauthGithubLogin,
  oauthGoogleLogin,
  oauthBindUser,
} from '@/api/auth.js'
import { useSettingStore } from '@/stores/setting.js'
import { useUserStore } from '@/stores/user.js'
import { useAccountStore } from '@/stores/account.js'
import { isEmail } from '@/utils/verify.js'
import { setStorage, removeStorage } from '@/utils/storage.js'
import { getApiOrigin } from '@/config/env.js'
import { cvtR2Url } from '@/utils/email-html.js'
import { buildThemeClass } from '@/utils/appearance.js'
import { setI18nLocale } from '@/i18n/index.js'
import { showToast } from '@/utils/app-init.js'

const { t } = useI18n()
const settingStore = useSettingStore()
const userStore = useUserStore()
const accountStore = useAccountStore()

const mode = ref('login')
const showPwd = ref(false)
const loading = ref(false)
const suffix = ref('')
const showServerModal = ref(false)
const serverInput = ref('')
const currentApiOrigin = ref(getApiOrigin())

const showBindModal = ref(false)
const bindForm = reactive({ email: '', oauthUserId: '', code: '' })

const loginForm = reactive({ email: '', password: '' })
const regForm = reactive({ email: '', password: '', confirmPassword: '', code: '' })

const themeClass = computed(() => buildThemeClass(settingStore.activeColorTheme, settingStore.dark))
const loginTemplate = computed(() => settingStore.settings.loginTemplate || 'editorial')
const domainList = computed(() => settingStore.domainList || [])
const hideLoginDomain = computed(() => settingStore.settings.loginDomain === 1)
const showLoginSuffix = computed(() => !hideLoginDomain.value && !loginForm.email.includes('@'))

const suffixIndex = computed(() => {
  const idx = domainList.value.indexOf(suffix.value)
  return idx >= 0 ? idx : 0
})

const needLoginTurnstile = computed(() => {
  const s = settingStore.settings
  return s.loginVerify === 0 || (s.loginVerify === 2 && s.loginVerifyOpen)
})

const brandSubtitle = computed(() => {
  const tpl = loginTemplate.value
  if (tpl === 'window') return t('windowAccess')
  if (tpl === 'passport') return t('passportRoute')
  if (tpl === 'minimal') return t('simpleAndFocused')
  return t('privateMailbox')
})

const bgStyle = computed(() => {
  if (loginTemplate.value === 'custom' && settingStore.settings.background) {
    return {
      backgroundImage: `url(${cvtR2Url(settingStore.settings.background, settingStore.settings.r2Domain)})`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    }
  }
  return {}
})

const oauthProviders = computed(() => {
  const all = [
    { key: 'google', label: 'Google' },
    { key: 'github', label: 'GitHub' },
    { key: 'linuxdo', label: 'LinuxDo' },
  ]
  return all.filter((p) => settingStore.settings[p.key + 'Switch'] === 0)
})

watch(
  domainList,
  (list) => {
    if (!suffix.value && list.length > 0) suffix.value = list[0]
  },
  { immediate: true }
)

onLoad(async () => {
  await settingStore.loadWebsiteConfig()
  if (!suffix.value && domainList.value.length > 0) {
    suffix.value = domainList.value[0]
  }
  // #ifdef H5
  handleH5OAuthCallback()
  // #endif
})

function onSuffixChange(e) {
  const idx = Number(e.detail.value || 0)
  if (domainList.value[idx]) suffix.value = domainList.value[idx]
}

function toggleLang() {
  const next = settingStore.lang === 'zh' ? 'en' : 'zh'
  settingStore.setLang(next)
  setI18nLocale(next)
}

function getLoginEmail(raw) {
  const trimmed = String(raw || '').trim()
  return hideLoginDomain.value || trimmed.includes('@') ? trimmed : trimmed + suffix.value
}

function getFullEmail(raw) {
  const trimmed = String(raw || '').trim()
  return hideLoginDomain.value ? trimmed : trimmed + suffix.value
}

async function finishLogin(token) {
  setStorage('token', token)
  await settingStore.loadWebsiteConfig()
  const user = await userStore.fetchUserInfo()
  if (user?.account) {
    accountStore.setCurrentAccount(user.account)
  }
  if (userStore.hasPerm('account:query')) {
    accountStore.loadAccounts(true).catch(() => {})
  }
  uni.switchTab({
    url: '/pages/inbox/index',
    fail() {
      uni.reLaunch({ url: '/pages/inbox/index' })
    },
  })
}

async function submitLogin() {
  if (loading.value) return
  if (!loginForm.email.trim()) return showToast(t('emptyEmailMsg'))
  const email = getLoginEmail(loginForm.email)
  if (!isEmail(email)) return showToast(t('notEmailMsg'))
  if (!loginForm.password) return showToast(t('emptyPwdMsg'))

  loading.value = true
  try {
    const data = await login(email, loginForm.password, '')
    await finishLogin(data.token)
  } catch (err) {
    if (err?.code === 400) {
      settingStore.settings.loginVerifyOpen = true
    }
  } finally {
    loading.value = false
  }
}

async function submitRegister() {
  if (loading.value) return
  if (!regForm.email.trim()) return showToast(t('emptyEmailMsg'))
  const prefix = regForm.email.trim().split('@')[0]
  if (prefix.length < (settingStore.settings.minEmailPrefix || 0)) {
    return showToast(t('minEmailPrefix', { msg: settingStore.settings.minEmailPrefix }))
  }
  const email = getFullEmail(regForm.email)
  if (!isEmail(email)) return showToast(t('notEmailMsg'))
  if (!regForm.password) return showToast(t('emptyPwdMsg'))
  if (regForm.password.length < 6) return showToast(t('pwdLengthMsg'))
  if (regForm.password !== regForm.confirmPassword) return showToast(t('confirmPwdFailMsg'))
  if (settingStore.settings.regKey === 0 && !regForm.code.trim()) {
    return showToast(t('emptyRegKeyMsg'))
  }

  loading.value = true
  try {
    const res = await register({
      email,
      password: regForm.password,
      token: '',
      code: regForm.code.trim() || null,
    })
    if (res && typeof res.regVerifyOpen === 'boolean') {
      settingStore.settings.regVerifyOpen = res.regVerifyOpen
    }
    showToast(t('regSuccessMsg'), 'success')
    loginForm.email = regForm.email
    regForm.password = ''
    regForm.confirmPassword = ''
    regForm.code = ''
    mode.value = 'login'
  } finally {
    loading.value = false
  }
}

// #ifdef H5
function startOAuth(provider) {
  const clientId = settingStore.settings[provider + 'ClientId']
  const redirectUri = encodeURIComponent(window.location.origin + window.location.pathname)
  sessionStorage.setItem('oauthProvider', provider)
  const urls = {
    linuxdo: `https://connect.linux.do/oauth2/authorize?client_id=${clientId}&redirect_uri=${redirectUri}&response_type=code&scope=openid+profile+email&state=${provider}`,
    github: `https://github.com/login/oauth/authorize?client_id=${clientId}&redirect_uri=${redirectUri}&scope=user:email&state=${provider}`,
    google: `https://accounts.google.com/o/oauth2/v2/auth?client_id=${clientId}&redirect_uri=${redirectUri}&response_type=code&scope=openid+profile+email&state=${provider}`,
  }
  window.location.href = urls[provider]
}

async function handleH5OAuthCallback() {
  const params = new URLSearchParams(window.location.search)
  const code = params.get('code')
  const provider = params.get('state') || sessionStorage.getItem('oauthProvider')
  if (!code || !provider) return
  sessionStorage.removeItem('oauthProvider')
  window.history.replaceState({}, '', window.location.origin + window.location.pathname + window.location.hash)

  const fnMap = { linuxdo: oauthLinuxDoLogin, github: oauthGithubLogin, google: oauthGoogleLogin }
  if (!fnMap[provider]) return
  loading.value = true
  try {
    const data = await fnMap[provider](code, window.location.origin + window.location.pathname)
    bindForm.oauthUserId = data?.userInfo?.oauthUserId || ''
    if (!data?.token) {
      showBindModal.value = true
      showToast('请注册绑定一个邮箱')
    } else {
      await finishLogin(data.token)
    }
  } finally {
    loading.value = false
  }
}
// #endif

async function submitOAuthBind() {
  if (!bindForm.email.trim()) return showToast(t('emptyEmailMsg'))
  const email = getFullEmail(bindForm.email)
  if (!isEmail(email)) return showToast(t('notEmailMsg'))
  if (settingStore.settings.regKey === 0 && !bindForm.code.trim()) {
    return showToast(t('emptyRegKeyMsg'))
  }
  const data = await oauthBindUser({
    email,
    oauthUserId: bindForm.oauthUserId,
    code: bindForm.code.trim(),
  })
  showBindModal.value = false
  await finishLogin(data.token)
}

function openServerModal() {
  serverInput.value = currentApiOrigin.value
  showServerModal.value = true
}

async function saveServerOrigin() {
  const val = serverInput.value.trim().replace(/\/+$/, '')
  if (val && !/^https?:\/\//i.test(val)) {
    return showToast('请输入以 https:// 或 http:// 开头的地址')
  }
  if (val) {
    setStorage('api_origin', val)
  } else {
    removeStorage('api_origin')
  }
  currentApiOrigin.value = getApiOrigin()
  showServerModal.value = false
  await settingStore.loadWebsiteConfig(true)
  showToast('节点已更新', 'success')
}
</script>

<style lang="scss" scoped>
.login-page {
  position: relative;
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40rpx 32rpx;
  background-color: var(--xi-bg);
}

.login-backdrop {
  position: fixed;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(circle at 18% 12%, var(--xi-primary-soft), transparent 48%),
    radial-gradient(circle at 86% 88%, var(--xi-primary-soft), transparent 52%);
}

.login-shell {
  position: relative;
  z-index: 2;
  width: 100%;
  max-width: 680rpx;
  display: flex;
  flex-direction: column;
  gap: 28rpx;
}

.brand-row {
  display: flex;
  align-items: center;
  gap: 18rpx;
}

.brand-badge {
  width: 84rpx;
  height: 84rpx;
  border-radius: 22rpx;
  background: var(--xi-gradient);
  color: #ffffff;
  font-size: 42rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 10rpx 24rpx rgba(99, 102, 241, 0.35);
}

.brand-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.brand-title {
  font-size: 38rpx;
  font-weight: 800;
  color: var(--xi-text);
}

.brand-sub {
  font-size: 20rpx;
  letter-spacing: 2rpx;
  color: var(--xi-text-3);
}

.lang-toggle {
  padding: 10rpx 20rpx;
  border-radius: 999rpx;
  background-color: var(--xi-surface);
  border: 1px solid var(--xi-border);
  font-size: 24rpx;
  color: var(--xi-text-2);
  font-weight: 600;
}

.auth-card {
  background-color: var(--xi-surface);
  border: 1px solid var(--xi-border);
  border-radius: 28rpx;
  padding: 40rpx 36rpx;
  box-shadow: var(--xi-shadow-lg);
}

.card-heading {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  margin-bottom: 28rpx;
}

.card-title {
  font-size: 38rpx;
  font-weight: 700;
  color: var(--xi-text);
}

.card-desc {
  font-size: 24rpx;
  color: var(--xi-text-3);
}

.mode-tabs {
  display: flex;
  background-color: var(--xi-surface-2);
  border-radius: 16rpx;
  padding: 6rpx;
  margin-bottom: 28rpx;
}

.mode-tab {
  flex: 1;
  text-align: center;
  padding: 14rpx 0;
  border-radius: 12rpx;
  font-size: 26rpx;
  color: var(--xi-text-2);
  font-weight: 600;

  &.active {
    background-color: var(--xi-surface);
    color: var(--xi-primary);
    box-shadow: 0 2rpx 8rpx rgba(15, 23, 42, 0.08);
  }
}

.form-col {
  display: flex;
  flex-direction: column;
  gap: 22rpx;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.field-label {
  font-size: 24rpx;
  font-weight: 600;
  color: var(--xi-text-2);
}

.email-group,
.pwd-group {
  display: flex;
  align-items: center;
  background-color: var(--xi-surface-2);
  border: 1px solid var(--xi-border);
  border-radius: 16rpx;
  overflow: hidden;
}

.email-input {
  flex: 1;
  min-width: 0;
  height: 82rpx;
  padding: 0 22rpx;
  font-size: 28rpx;
  color: var(--xi-text);
}

.suffix-chip {
  height: 82rpx;
  padding: 0 20rpx;
  border-left: 1px solid var(--xi-border);
  background-color: var(--xi-surface);
  display: flex;
  align-items: center;
  gap: 6rpx;
  font-size: 25rpx;
  font-weight: 600;
  color: var(--xi-text-2);
}

.suffix-arrow {
  font-size: 20rpx;
}

.pwd-eye {
  padding: 0 22rpx;
  font-size: 24rpx;
  color: var(--xi-primary);
  font-weight: 600;
}

.turnstile-warn {
  padding: 16rpx 20rpx;
  border-radius: 14rpx;
  background-color: var(--xi-warning-soft);
  color: var(--xi-warning);
  font-size: 23rpx;
  line-height: 1.5;
}

.submit-btn {
  width: 100%;
  height: 86rpx;
  line-height: 86rpx;
  border-radius: 18rpx;
  background: var(--xi-gradient);
  color: #ffffff;
  font-size: 30rpx;
  font-weight: 700;
  margin-top: 8rpx;
}

.oauth-section {
  margin-top: 12rpx;
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}

.divider-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.divider-line {
  flex: 1;
  height: 1px;
  background-color: var(--xi-border);
}

.divider-text {
  font-size: 22rpx;
  color: var(--xi-text-3);
}

.oauth-grid {
  display: flex;
  gap: 14rpx;
}

.oauth-btn {
  flex: 1;
  height: 74rpx;
  border-radius: 14rpx;
  border: 1px solid var(--xi-border);
  background-color: var(--xi-surface-2);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 25rpx;
  font-weight: 600;
  color: var(--xi-text);
}

.server-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  padding: 12rpx 20rpx;
}

.server-label {
  font-size: 22rpx;
  color: var(--xi-text-3);
}

.server-edit {
  font-size: 22rpx;
  color: var(--xi-primary);
  font-weight: 600;
}

.modal-tip {
  display: block;
  font-size: 24rpx;
  color: var(--xi-text-2);
  margin-bottom: 18rpx;
  line-height: 1.5;
}
</style>
