<template>
  <view :class="['xi-page', themeClass]">
    <XiNavBar :title="settingStore.settings.title || 'ZF Mail'" />

    <view class="more-body xi-safe-bottom">
      <!-- 用户资料卡片 -->
      <view class="xi-card profile-card">
        <view class="avatar-box">
          <text>{{ avatarChar }}</text>
        </view>
        <view class="profile-info">
          <view class="name-line">
            <text class="profile-name">{{ userStore.user.name || 'User' }}</text>
            <text class="xi-tag">{{ userStore.user.role?.name || $t('normal') }}</text>
          </view>
          <text class="profile-email">{{ userStore.user.email || '' }}</text>
          <view class="quota-line">
            <text class="quota-item">{{ $t('sendCount') }} {{ sendQuotaText }}</text>
            <text class="quota-item">{{ $t('accountCount') }} {{ accountQuotaText }}</text>
          </view>
        </view>
      </view>

      <!-- 邮件功能入口 -->
      <view class="xi-card menu-card">
        <text class="group-title">{{ $t('mailServices') }}</text>
        <view class="menu-grid">
          <view v-if="canSend" class="menu-cell" @tap="go('/pages/compose/index')">
            <text class="cell-icon">✎</text>
            <text class="cell-label">{{ $t('compose') }}</text>
          </view>
          <view v-if="canSend" class="menu-cell" @tap="go('/pages/draft/index')">
            <text class="cell-icon">📝</text>
            <text class="cell-label">{{ $t('drafts') }} ({{ draftStore.drafts.length }})</text>
          </view>
          <view class="menu-cell" @tap="go('/pages/accounts/index')">
            <text class="cell-icon">📬</text>
            <text class="cell-label">{{ $t('emailAccount') }}</text>
          </view>
          <view class="menu-cell" @tap="go('/pages/settings/index')">
            <text class="cell-icon">⚙</text>
            <text class="cell-label">{{ $t('settings') }}</text>
          </view>
        </view>
      </view>

      <!-- 管理员控制台（按 permKeys 动态渲染，与网页端 perm.js 一致） -->
      <view v-if="adminMenus.length" class="xi-card menu-card">
        <text class="group-title">{{ $t('manage') }}</text>
        <view class="menu-list">
          <view
            v-for="item in adminMenus"
            :key="item.url"
            class="menu-row"
            @tap="go(item.url)"
          >
            <view class="row-left">
              <text class="row-icon">{{ item.icon }}</text>
              <text class="row-label">{{ item.label }}</text>
            </view>
            <text class="row-arrow">›</text>
          </view>
        </view>
      </view>

      <!-- 退出登录 -->
      <view class="xi-btn xi-btn-danger logout-btn" @tap="handleLogout">
        {{ $t('logOut') }}
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useI18n } from 'vue-i18n'
import XiNavBar from '@/components/XiNavBar.vue'
import { logout } from '@/api/auth.js'
import { useUserStore } from '@/stores/user.js'
import { useSettingStore } from '@/stores/setting.js'
import { useAccountStore } from '@/stores/account.js'
import { useEmailStore } from '@/stores/email.js'
import { useDraftStore } from '@/stores/draft.js'
import { buildThemeClass } from '@/utils/appearance.js'
import { ensureAppReady, showConfirm } from '@/utils/app-init.js'

const { t } = useI18n()
const userStore = useUserStore()
const settingStore = useSettingStore()
const accountStore = useAccountStore()
const emailStore = useEmailStore()
const draftStore = useDraftStore()

const themeClass = computed(() => buildThemeClass(settingStore.activeColorTheme, settingStore.dark))
const canSend = computed(() => userStore.hasPerm('email:send'))
const avatarChar = computed(() =>
  String(userStore.user?.name || userStore.user?.email || 'U')
    .charAt(0)
    .toUpperCase()
)

const sendQuotaText = computed(() => {
  const role = userStore.user?.role
  if (!role || userStore.isAdmin) return t('unlimited')
  if (role.sendType === 'ban') return t('sendBanned')
  if (role.sendType === 'internal') return t('sendInternal')
  if (role.sendCount == null) return t('unlimited')
  return `${userStore.user.sendCount || 0} / ${role.sendCount}`
})

const accountQuotaText = computed(() => {
  const role = userStore.user?.role
  if (!role || userStore.isAdmin || role.accountCount == null) return t('unlimited')
  return `${accountStore.accounts.length} / ${role.accountCount}`
})

const adminMenus = computed(() => {
  const items = [
    { perm: 'analysis:query', icon: '📊', label: t('analytics'), url: '/pkg-analysis/analysis/index' },
    { perm: 'all-email:query', icon: '🗂', label: t('allMail'), url: '/pkg-admin/all-email/index' },
    { perm: 'user:query', icon: '👥', label: t('allUsers'), url: '/pkg-admin/users/index' },
    { perm: 'role:query', icon: '🛡', label: t('permissions'), url: '/pkg-admin/roles/index' },
    { perm: 'reg-key:query', icon: '🔑', label: t('inviteCode'), url: '/pkg-admin/reg-key/index' },
    { perm: 'setting:query', icon: '🛠', label: t('SystemSettings'), url: '/pkg-admin/sys-setting/index' },
  ]
  return items.filter((i) => userStore.hasPerm(i.perm))
})

onShow(async () => {
  await ensureAppReady({ requireAuth: true })
})

function go(url) {
  uni.navigateTo({ url })
}

async function handleLogout() {
  const ok = await showConfirm('确认退出当前账号吗？')
  if (!ok) return
  try {
    await logout()
  } catch {
    // 忽略服务端退出失败
  }
  userStore.clear()
  accountStore.clear()
  emailStore.clear()
  uni.reLaunch({ url: '/pages/login/index' })
}
</script>

<style lang="scss" scoped>
.more-body {
  padding: 20rpx 24rpx;
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.profile-card {
  padding: 28rpx 24rpx;
  display: flex;
  align-items: center;
  gap: 22rpx;
}

.avatar-box {
  width: 100rpx;
  height: 100rpx;
  border-radius: 26rpx;
  background: var(--xi-gradient);
  color: #ffffff;
  font-size: 44rpx;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.profile-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}

.name-line {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.profile-name {
  font-size: 32rpx;
  font-weight: 800;
  color: var(--xi-text);
}

.profile-email {
  font-size: 24rpx;
  color: var(--xi-text-2);
  word-break: break-all;
}

.quota-line {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
  margin-top: 4rpx;
}

.quota-item {
  font-size: 22rpx;
  color: var(--xi-text-3);
}

.menu-card {
  padding: 22rpx 24rpx;
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}

.group-title {
  font-size: 26rpx;
  font-weight: 700;
  color: var(--xi-text-3);
}

.menu-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 14rpx;
}

.menu-cell {
  padding: 22rpx 18rpx;
  border-radius: 16rpx;
  background-color: var(--xi-surface-2);
  display: flex;
  align-items: center;
  gap: 14rpx;
}

.cell-icon {
  font-size: 34rpx;
}

.cell-label {
  font-size: 26rpx;
  font-weight: 600;
  color: var(--xi-text);
}

.menu-list {
  display: flex;
  flex-direction: column;
}

.menu-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 22rpx 6rpx;
  border-bottom: 1px solid var(--xi-border-light);

  &:last-child {
    border-bottom: none;
  }
}

.row-left {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.row-icon {
  font-size: 32rpx;
}

.row-label {
  font-size: 28rpx;
  font-weight: 600;
  color: var(--xi-text);
}

.row-arrow {
  font-size: 36rpx;
  color: var(--xi-text-3);
}

.logout-btn {
  width: 100%;
  height: 84rpx;
}
</style>
