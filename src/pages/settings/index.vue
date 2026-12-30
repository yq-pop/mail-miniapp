<template>
  <view :class="['xi-page', themeClass]">
    <XiNavBar :title="$t('settings')" :show-back="true" />

    <view class="settings-body xi-safe-bottom">
      <!-- 账户与密码 -->
      <view class="xi-card section-card">
        <text class="section-title">{{ $t('profile') }}</text>

        <view class="setting-row">
          <text class="row-key">{{ $t('username') }}</text>
          <view class="row-val">
            <text>{{ userStore.user.name || '-' }}</text>
            <text class="row-link" @tap="openEditName">{{ $t('change') }}</text>
          </view>
        </view>

        <view class="setting-row">
          <text class="row-key">{{ $t('emailAccount') }}</text>
          <text class="row-val-text" @tap="copyText(userStore.user.email, $t('copySuccessMsg'))">
            {{ userStore.user.email || '-' }}
          </text>
        </view>

        <view class="setting-row">
          <text class="row-key">{{ $t('password') }}</text>
          <view class="xi-btn xi-btn-primary xi-btn-sm" @tap="showPwdModal = true">
            {{ $t('changePwdBtn') }}
          </view>
        </view>
      </view>

      <!-- 语言与主题 -->
      <view class="xi-card section-card">
        <text class="section-title">{{ $t('appearance') }}</text>

        <view class="setting-row">
          <text class="row-key">{{ $t('preferredLanguage') }}</text>
          <view class="seg-group">
            <view class="seg-btn" :class="{ active: settingStore.lang === 'zh' }" @tap="switchLang('zh')">
              中文
            </view>
            <view class="seg-btn" :class="{ active: settingStore.lang === 'en' }" @tap="switchLang('en')">
              English
            </view>
          </view>
        </view>

        <view class="setting-row">
          <text class="row-key">{{ $t('themeStyle') }}</text>
          <view class="seg-group">
            <view class="seg-btn" :class="{ active: !settingStore.dark }" @tap="settingStore.setDark(false)">
              {{ $t('lightTheme') }}
            </view>
            <view class="seg-btn" :class="{ active: settingStore.dark }" @tap="settingStore.setDark(true)">
              {{ $t('darkTheme') }}
            </view>
          </view>
        </view>

        <view class="color-section">
          <view class="color-head">
            <text class="row-key">{{ $t('colorTheme') }}</text>
            <text class="row-link" @tap="settingStore.setPersonalColor('')">{{ $t('followSiteDefault') }}</text>
          </view>
          <view class="color-grid">
            <view
              v-for="item in COLOR_THEMES"
              :key="item.id"
              class="color-chip"
              :class="{ active: settingStore.activeColorTheme === item.id }"
              @tap="settingStore.setPersonalColor(item.id)"
            >
              <view class="color-dot" :style="{ background: item.gradient }" />
              <text class="color-name">{{ $t(item.labelKey) }}</text>
            </view>
          </view>
        </view>
      </view>

      <!-- 系统公告 -->
      <view class="xi-card section-card">
        <text class="section-title">{{ $t('noticeTitle') }}</text>
        <view class="setting-row">
          <text class="row-key">{{ $t('noticeInfo') }}</text>
          <view class="xi-btn xi-btn-sm" @tap="showNotice = true">{{ $t('viewNotice') }}</view>
        </view>
      </view>

      <!-- 危险操作：删除账户 -->
      <view v-if="userStore.hasPerm('my:delete')" class="xi-card section-card danger-card">
        <text class="section-title danger">{{ $t('deleteUser') }}</text>
        <text class="danger-desc">{{ $t('delAccountMsg') }}</text>
        <view class="xi-btn xi-btn-danger" @tap="handleDeleteAccount">
          {{ $t('deleteUserBtn') }}
        </view>
      </view>
    </view>

    <!-- 改名弹窗 -->
    <view v-if="showNameModal" class="xi-modal-mask" @tap="showNameModal = false">
      <view class="xi-modal-card" @tap.stop>
        <view class="xi-modal-header">
          <text>{{ $t('changeUserName') }}</text>
          <text @tap="showNameModal = false">✕</text>
        </view>
        <view class="xi-modal-body">
          <input v-model="nameInput" class="xi-input" :placeholder="$t('username')" />
        </view>
        <view class="xi-modal-footer">
          <view class="xi-btn xi-btn-sm" @tap="showNameModal = false">{{ $t('cancel') }}</view>
          <view class="xi-btn xi-btn-primary xi-btn-sm" @tap="submitName">{{ $t('save') }}</view>
        </view>
      </view>
    </view>

    <!-- 修改密码弹窗 -->
    <view v-if="showPwdModal" class="xi-modal-mask" @tap="showPwdModal = false">
      <view class="xi-modal-card" @tap.stop>
        <view class="xi-modal-header">
          <text>{{ $t('changePassword') }}</text>
          <text @tap="showPwdModal = false">✕</text>
        </view>
        <view class="xi-modal-body pwd-form">
          <input v-model="pwdForm.password" class="xi-input" password :placeholder="$t('newPassword')" />
          <input v-model="pwdForm.confirm" class="xi-input" password :placeholder="$t('confirmPassword')" />
        </view>
        <view class="xi-modal-footer">
          <view class="xi-btn xi-btn-sm" @tap="showPwdModal = false">{{ $t('cancel') }}</view>
          <view class="xi-btn xi-btn-primary xi-btn-sm" @tap="submitPwd">{{ $t('save') }}</view>
        </view>
      </view>
    </view>

    <NoticeModal
      :visible="showNotice"
      :title="settingStore.settings.noticeTitle"
      :content="settingStore.settings.noticeContent"
      @close="showNotice = false"
    />
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import XiNavBar from '@/components/XiNavBar.vue'
import NoticeModal from '@/components/NoticeModal.vue'
import { resetPassword, userDeleteSelf } from '@/api/my.js'
import { accountSetName } from '@/api/account.js'
import { useUserStore } from '@/stores/user.js'
import { useSettingStore } from '@/stores/setting.js'
import { useAccountStore } from '@/stores/account.js'
import { COLOR_THEMES, buildThemeClass } from '@/utils/appearance.js'
import { setI18nLocale } from '@/i18n/index.js'
import { copyText, showConfirm, showToast } from '@/utils/app-init.js'

const { t } = useI18n()
const userStore = useUserStore()
const settingStore = useSettingStore()
const accountStore = useAccountStore()

const themeClass = computed(() => buildThemeClass(settingStore.activeColorTheme, settingStore.dark))

const showNameModal = ref(false)
const nameInput = ref('')
const showPwdModal = ref(false)
const showNotice = ref(false)
const pwdForm = reactive({ password: '', confirm: '' })

function openEditName() {
  nameInput.value = userStore.user.name || ''
  showNameModal.value = true
}

async function submitName() {
  const val = nameInput.value.trim()
  if (!val) return showToast(t('emptyUserNameMsg'))
  await accountSetName(userStore.user.account.accountId, val)
  userStore.user.name = val
  if (accountStore.accounts[0]?.accountId === userStore.user.account.accountId) {
    accountStore.accounts[0].name = val
  }
  showNameModal.value = false
  showToast(t('saveSuccessMsg'), 'success')
}

async function submitPwd() {
  if (!pwdForm.password) return showToast(t('emptyPwdMsg'))
  if (pwdForm.password.length < 6) return showToast(t('pwdLengthMsg'))
  if (pwdForm.password !== pwdForm.confirm) return showToast(t('confirmPwdFailMsg'))
  await resetPassword(pwdForm.password)
  pwdForm.password = ''
  pwdForm.confirm = ''
  showPwdModal.value = false
  showToast(t('saveSuccessMsg'), 'success')
}

function switchLang(lang) {
  settingStore.setLang(lang)
  setI18nLocale(lang)
  showToast(t('saveSuccessMsg'), 'success')
}

async function handleDeleteAccount() {
  const ok = await showConfirm(t('delAccountConfirm'), t('warning'))
  if (!ok) return
  await userDeleteSelf()
  userStore.clear()
  accountStore.clear()
  showToast(t('delSuccessMsg'), 'success')
  uni.reLaunch({ url: '/pages/login/index' })
}
</script>

<style lang="scss" scoped>
.settings-body {
  padding: 20rpx 24rpx;
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.section-card {
  padding: 26rpx 24rpx;
  display: flex;
  flex-direction: column;
  gap: 22rpx;
}

.section-title {
  font-size: 30rpx;
  font-weight: 800;
  color: var(--xi-text);

  &.danger {
    color: var(--xi-danger);
  }
}

.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.row-key {
  font-size: 26rpx;
  font-weight: 600;
  color: var(--xi-text-2);
}

.row-val {
  display: flex;
  align-items: center;
  gap: 14rpx;
  font-size: 26rpx;
}

.row-val-text {
  font-size: 25rpx;
  color: var(--xi-text);
  word-break: break-all;
}

.row-link {
  font-size: 24rpx;
  color: var(--xi-primary);
  font-weight: 600;
}

.seg-group {
  display: flex;
  background-color: var(--xi-surface-2);
  padding: 4rpx;
  border-radius: 14rpx;
}

.seg-btn {
  padding: 10rpx 22rpx;
  border-radius: 10rpx;
  font-size: 24rpx;
  color: var(--xi-text-2);

  &.active {
    background-color: var(--xi-surface);
    color: var(--xi-primary);
    font-weight: 700;
  }
}

.color-section {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}

.color-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.color-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.color-chip {
  display: inline-flex;
  align-items: center;
  gap: 10rpx;
  padding: 10rpx 18rpx;
  border-radius: 14rpx;
  background-color: var(--xi-surface-2);
  border: 1px solid var(--xi-border);

  &.active {
    border-color: var(--xi-primary);
    background-color: var(--xi-primary-soft);
  }
}

.color-dot {
  width: 26rpx;
  height: 26rpx;
  border-radius: 999rpx;
}

.color-name {
  font-size: 23rpx;
  color: var(--xi-text);
}

.danger-desc {
  font-size: 24rpx;
  color: var(--xi-text-2);
}

.pwd-form {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}
</style>
