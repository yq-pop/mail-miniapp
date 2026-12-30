<template>
  <view :class="['xi-page', themeClass]">
    <XiNavBar :title="$t('SystemSettings')" :show-back="true">
      <template #right>
        <text class="nav-act" @tap="loadSetting">{{ $t('refresh') }}</text>
      </template>
    </XiNavBar>

    <view v-if="loading" class="loading-box">
      <text>{{ $t('loadingMailContent') }}</text>
    </view>

    <view v-else class="sys-body xi-safe-bottom">
      <!-- 1. 网站基础设置 -->
      <view class="xi-card group-card">
        <text class="group-title">{{ $t('websiteSetting') }}</text>
        <view class="switch-row">
          <text>{{ $t('websiteReg') }}</text>
          <switch :checked="setting.register === 0" @change="toggleField('register', $event.detail.value ? 0 : 1)" />
        </view>
        <view class="switch-row">
          <text>{{ $t('loginDomain') }}</text>
          <switch :checked="setting.loginDomain === 1" @change="toggleField('loginDomain', $event.detail.value ? 1 : 0)" />
        </view>
        <view class="switch-row">
          <text>{{ $t('addAccount') }}</text>
          <switch :checked="setting.addEmail === 0" @change="toggleField('addEmail', $event.detail.value ? 0 : 1)" />
        </view>
        <view class="switch-row">
          <text>{{ $t('multipleEmail') }}</text>
          <switch :checked="setting.manyEmail === 0" @change="toggleField('manyEmail', $event.detail.value ? 0 : 1)" />
        </view>
        <view class="switch-row">
          <text>{{ $t('syncDelete') }}</text>
          <switch :checked="setting.syncDelete === 0" @change="toggleField('syncDelete', $event.detail.value ? 0 : 1)" />
        </view>
        <view class="switch-row">
          <text>{{ $t('regKey') }}</text>
          <picker :range="regKeyLabels" :value="regKeyIdx" @change="onRegKeyChange">
            <view class="picker-chip">{{ regKeyLabels[regKeyIdx] }} ▾</view>
          </picker>
        </view>
        <view class="input-row">
          <text class="in-label">最小邮箱前缀长度</text>
          <input v-model="setting.minEmailPrefix" class="xi-input small-in" type="number" />
          <view class="xi-btn xi-btn-primary xi-btn-sm" @tap="saveField('minEmailPrefix', Number(setting.minEmailPrefix || 1))">
            {{ $t('save') }}
          </view>
        </view>
      </view>

      <!-- 2. 站点外观与品牌 -->
      <view class="xi-card group-card">
        <text class="group-title">{{ $t('customization') }} & {{ $t('appearance') }}</text>
        <view class="input-row">
          <input v-model="setting.title" class="xi-input flex-in" :placeholder="$t('websiteTitle')" />
          <view class="xi-btn xi-btn-primary xi-btn-sm" @tap="saveField('title', setting.title)">
            {{ $t('save') }}
          </view>
        </view>
        <text class="sub-cap">{{ $t('colorTheme') }}</text>
        <view class="chip-wrap">
          <view
            v-for="c in COLOR_THEMES"
            :key="c.id"
            class="opt-chip"
            :class="{ active: setting.colorTheme === c.id }"
            @tap="saveField('colorTheme', c.id)"
          >
            <view class="dot" :style="{ background: c.gradient }" />
            <text>{{ $t(c.labelKey) }}</text>
          </view>
        </view>
        <text class="sub-cap">{{ $t('loginPageStyle') }}</text>
        <view class="chip-wrap">
          <view
            v-for="tpl in LOGIN_TEMPLATES"
            :key="tpl.id"
            class="opt-chip"
            :class="{ active: setting.loginTemplate === tpl.id }"
            @tap="saveField('loginTemplate', tpl.id)"
          >
            <text>{{ $t(tpl.labelKey) }}</text>
          </view>
        </view>
      </view>

      <!-- 3. 邮件收发与实时刷新 -->
      <view class="xi-card group-card">
        <text class="group-title">{{ $t('emailSetting') }}</text>
        <view class="switch-row">
          <text>{{ $t('receiveEmail') }}</text>
          <switch :checked="setting.receive === 0" @change="toggleField('receive', $event.detail.value ? 0 : 1)" />
        </view>
        <view class="switch-row">
          <text>{{ $t('sendEmail') }}</text>
          <switch :checked="setting.send === 0" @change="toggleField('send', $event.detail.value ? 0 : 1)" />
        </view>
        <view class="switch-row">
          <text>{{ $t('autoRefresh') }} (WebSocket)</text>
          <switch
            :checked="setting.autoRefresh === 2"
            @change="toggleField('autoRefresh', $event.detail.value ? 2 : 1)"
          />
        </view>
        <view class="switch-row">
          <text>{{ $t('noRecipientTitle') }}</text>
          <switch
            :checked="setting.noRecipient === 0"
            @change="toggleField('noRecipient', $event.detail.value ? 0 : 1)"
          />
        </view>
        <view class="switch-row">
          <text>Workers AI {{ $t('codeRecognition') }}</text>
          <switch :checked="setting.aiCode === 0" @change="toggleField('aiCode', $event.detail.value ? 0 : 1)" />
        </view>
      </view>

      <!-- 4. 人机验证与存储 -->
      <view class="xi-card group-card">
        <text class="group-title">安全与存储</text>
        <view class="switch-row">
          <text>登录 Turnstile 验证</text>
          <switch
            :checked="setting.loginVerify === 0"
            @change="toggleField('loginVerify', $event.detail.value ? 0 : 1)"
          />
        </view>
        <view class="switch-row">
          <text>注册 Turnstile 验证</text>
          <switch
            :checked="setting.registerVerify === 0"
            @change="toggleField('registerVerify', $event.detail.value ? 0 : 1)"
          />
        </view>
        <view class="input-row">
          <input v-model="setting.r2Domain" class="xi-input flex-in" placeholder="R2 / OSS 公开域名" />
          <view class="xi-btn xi-btn-primary xi-btn-sm" @tap="saveField('r2Domain', setting.r2Domain)">
            {{ $t('save') }}
          </view>
        </view>
      </view>

      <!-- 5. 公告弹窗设置 -->
      <view class="xi-card group-card">
        <text class="group-title">{{ $t('noticeTitle') }}</text>
        <view class="switch-row">
          <text>{{ $t('noticePopup') }}</text>
          <switch :checked="setting.notice === 0" @change="toggleField('notice', $event.detail.value ? 0 : 1)" />
        </view>
        <input v-model="setting.noticeTitle" class="xi-input" :placeholder="$t('noticeTitle')" />
        <textarea v-model="setting.noticeContent" class="xi-textarea" placeholder="公告正文内容（支持文本）" />
        <view class="xi-btn xi-btn-primary" @tap="saveNotice">{{ $t('save') }}</view>
      </view>

      <!-- 6. 全局黑名单与转发 -->
      <view class="xi-card group-card">
        <text class="group-title">拦截黑名单</text>
        <textarea
          v-model="blacklistText"
          class="xi-textarea"
          placeholder="每行或逗号分隔输入拦截邮箱/域名"
        />
        <view class="xi-btn xi-btn-primary" @tap="saveBlacklist">{{ $t('save') }}</view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useI18n } from 'vue-i18n'
import XiNavBar from '@/components/XiNavBar.vue'
import { settingQuery, settingSet, setBlackList } from '@/api/admin.js'
import { useSettingStore } from '@/stores/setting.js'
import { COLOR_THEMES, LOGIN_TEMPLATES, buildThemeClass } from '@/utils/appearance.js'
import { ensureAppReady, showToast } from '@/utils/app-init.js'

const { t } = useI18n()
const settingStore = useSettingStore()
const themeClass = computed(() => buildThemeClass(settingStore.activeColorTheme, settingStore.dark))

const loading = ref(true)
const setting = reactive({})
const blacklistText = ref('')

const regKeyOptions = [
  { label: '必填', value: 0 },
  { label: '关闭', value: 1 },
  { label: '可选', value: 2 },
]
const regKeyLabels = regKeyOptions.map((o) => o.label)
const regKeyIdx = computed(() => Math.max(0, regKeyOptions.findIndex((o) => o.value === setting.regKey)))

onShow(async () => {
  const ok = await ensureAppReady({ requireAuth: true })
  if (!ok) return
  await loadSetting()
})

async function loadSetting() {
  loading.value = true
  try {
    const data = await settingQuery()
    Object.assign(setting, data || {})
    if (Array.isArray(setting.blacklist)) {
      blacklistText.value = setting.blacklist.join('\n')
    } else if (typeof setting.blacklist === 'string') {
      blacklistText.value = setting.blacklist
    }
  } finally {
    loading.value = false
  }
}

async function saveField(key, val) {
  setting[key] = val
  await settingSet({ [key]: val })
  Object.assign(settingStore.settings, { [key]: val })
  showToast(t('saveSuccessMsg'), 'success')
}

async function toggleField(key, val) {
  try {
    await saveField(key, val)
  } catch {
    await loadSetting()
  }
}

function onRegKeyChange(e) {
  const idx = Number(e.detail.value || 0)
  if (regKeyOptions[idx]) saveField('regKey', regKeyOptions[idx].value)
}

async function saveNotice() {
  await settingSet({
    notice: setting.notice,
    noticeTitle: setting.noticeTitle,
    noticeContent: setting.noticeContent,
  })
  settingStore.settings.notice = setting.notice
  settingStore.settings.noticeTitle = setting.noticeTitle
  settingStore.settings.noticeContent = setting.noticeContent
  showToast(t('saveSuccessMsg'), 'success')
}

async function saveBlacklist() {
  const items = blacklistText.value
    .split(/[\n,，\s]+/)
    .map((s) => s.trim())
    .filter(Boolean)
  await setBlackList({ list: items })
  showToast(t('saveSuccessMsg'), 'success')
}
</script>

<style lang="scss" scoped>
.nav-act {
  font-size: 25rpx;
  color: var(--xi-primary);
  font-weight: 600;
}

.loading-box {
  padding: 100rpx 0;
  text-align: center;
  color: var(--xi-text-3);
}

.sys-body {
  padding: 20rpx 24rpx;
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.group-card {
  padding: 26rpx 24rpx;
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}

.group-title {
  font-size: 30rpx;
  font-weight: 800;
  color: var(--xi-text);
}

.switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 26rpx;
  color: var(--xi-text);
}

.picker-chip {
  padding: 8rpx 20rpx;
  border-radius: 12rpx;
  background-color: var(--xi-surface-2);
  border: 1px solid var(--xi-border);
  font-size: 24rpx;
}

.input-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.in-label {
  font-size: 25rpx;
  color: var(--xi-text-2);
  flex: 1;
}

.small-in {
  width: 140rpx;
  text-align: center;
}

.flex-in {
  flex: 1;
}

.sub-cap {
  font-size: 24rpx;
  font-weight: 600;
  color: var(--xi-text-2);
}

.chip-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}

.opt-chip {
  display: inline-flex;
  align-items: center;
  gap: 8rpx;
  padding: 10rpx 18rpx;
  border-radius: 12rpx;
  background-color: var(--xi-surface-2);
  border: 1px solid var(--xi-border);
  font-size: 23rpx;

  &.active {
    background-color: var(--xi-primary-soft);
    border-color: var(--xi-primary);
    color: var(--xi-primary);
    font-weight: 700;
  }
}

.dot {
  width: 22rpx;
  height: 22rpx;
  border-radius: 999rpx;
}
</style>
