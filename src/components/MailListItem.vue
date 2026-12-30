<template>
  <view
    class="mail-item"
    :class="{
      'is-unread': showUnread && item.unread === 0,
      'is-selected': selected,
    }"
    @tap="$emit('open', item)"
    @longpress="$emit('longpress', item)"
  >
    <view v-if="selectMode" class="mail-check" @tap.stop="$emit('toggle-select', item)">
      <view class="check-box" :class="{ checked: selected }">
        <text v-if="selected" class="check-mark">✓</text>
      </view>
    </view>

    <view class="mail-avatar" :style="{ background: avatarColor }">
      <text class="avatar-char">{{ avatarText }}</text>
      <view v-if="showUnread && item.unread === 0" class="unread-dot" />
    </view>

    <view class="mail-main">
      <view class="mail-row-top">
        <view class="mail-sender-wrap">
          <text class="mail-sender">{{ displaySender }}</text>
          <text v-if="item.isDel === 1" class="mini-tag danger">{{ $t('deletedMailTag') }}</text>
        </view>
        <text class="mail-time">{{ formattedTime }}</text>
      </view>

      <view class="mail-row-mid">
        <text class="mail-subject">{{ item.subject || '(' + $t('noSubject') + ')' }}</text>
        <view v-if="showStar" class="star-btn" @tap.stop="$emit('toggle-star', item)">
          <text :class="['star-icon', item.isStar ? 'active' : '']">{{ item.isStar ? '★' : '☆' }}</text>
        </view>
      </view>

      <view v-if="previewText" class="mail-snippet">
        <text class="snippet-text">{{ previewText }}</text>
      </view>

      <view class="mail-meta">
        <text v-if="showStatus && statusLabel" :class="['mini-tag', statusTone]">{{ statusLabel }}</text>
        <text v-if="item.verifyCode" class="code-pill" @tap.stop="copyVerifyCode">
          {{ $t('codeLabel') }}{{ item.verifyCode }}
        </text>
        <text v-if="item.attCount > 0 || (item.attList && item.attList.length > 0)" class="att-pill">
          📎 {{ item.attCount || item.attList.length }}
        </text>
        <text v-if="showUserInfo && item.toEmail" class="to-pill">→ {{ item.toEmail }}</text>
        <text v-if="showUserInfo && item.userEmail" class="user-pill">@ {{ item.userEmail }}</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { fromNow } from '@/utils/day.js'
import { parseAddressList, stripHtmlToText } from '@/utils/email-html.js'
import { copyText } from '@/utils/app-init.js'
import { useSettingStore } from '@/stores/setting.js'

const props = defineProps({
  item: { type: Object, required: true },
  type: { type: String, default: 'inbox' },
  showStar: { type: Boolean, default: true },
  showUnread: { type: Boolean, default: false },
  showStatus: { type: Boolean, default: false },
  showUserInfo: { type: Boolean, default: false },
  selectMode: { type: Boolean, default: false },
  selected: { type: Boolean, default: false },
})

defineEmits(['open', 'toggle-star', 'toggle-select', 'longpress'])

const { t } = useI18n()
const settingStore = useSettingStore()

const displaySender = computed(() => {
  if (props.type === 'send') {
    const rec = parseAddressList(props.item.recipient)
    return rec.join(', ') || props.item.toEmail || `(${t('noRecipient')})`
  }
  if (props.type === 'draft') {
    const rec = Array.isArray(props.item.receiveEmail) ? props.item.receiveEmail : []
    return rec.join(', ') || `(${t('noRecipient')})`
  }
  return props.item.name || props.item.sendEmail || t('unknown')
})

const avatarText = computed(() => {
  const s = String(displaySender.value || 'M').trim()
  return s.charAt(0).toUpperCase() || 'M'
})

const avatarPalette = ['#6366f1', '#3d8b84', '#0ea5e9', '#10b981', '#f59e0b', '#f43f5e', '#a855f7']
const avatarColor = computed(() => {
  const str = String(props.item.sendEmail || props.item.subject || props.item.emailId || 'a')
  let hash = 0
  for (let i = 0; i < str.length; i++) hash = (hash * 31 + str.charCodeAt(i)) % 997
  return avatarPalette[Math.abs(hash) % avatarPalette.length]
})

const formattedTime = computed(() => fromNow(props.item.createTime, settingStore.lang))

const previewText = computed(() => {
  if (props.item.text) return String(props.item.text).replace(/\s+/g, ' ').slice(0, 90)
  if (props.item.content) return stripHtmlToText(props.item.content).slice(0, 90)
  return ''
})

const statusLabel = computed(() => {
  const s = props.item.status
  if (s === 0) return t('received')
  if (s === 1) return t('delivered')
  if (s === 2) return t('delivered')
  if (s === 3) return t('bounced')
  if (s === 4) return t('complained')
  if (s === 5) return t('delayed')
  return ''
})

const statusTone = computed(() => {
  const s = props.item.status
  if (s === 3) return 'danger'
  if (s === 4 || s === 5) return 'warning'
  if (s === 1 || s === 2) return 'success'
  return 'muted'
})

function copyVerifyCode() {
  if (!props.item.verifyCode) return
  copyText(props.item.verifyCode, t('copySuccessMsg'))
}
</script>

<style lang="scss" scoped>
.mail-item {
  display: flex;
  align-items: flex-start;
  gap: 20rpx;
  padding: 24rpx 28rpx;
  background-color: var(--xi-surface);
  border-bottom: 1px solid var(--xi-border-light);
  transition: background-color 0.15s;

  &.is-unread {
    background-color: var(--xi-primary-soft);
  }

  &.is-selected {
    background-color: var(--xi-primary-soft);
  }
}

.mail-check {
  padding-top: 14rpx;
}

.check-box {
  width: 40rpx;
  height: 40rpx;
  border-radius: 10rpx;
  border: 2rpx solid var(--xi-border);
  background-color: var(--xi-surface);
  display: flex;
  align-items: center;
  justify-content: center;

  &.checked {
    background-color: var(--xi-primary);
    border-color: var(--xi-primary);
  }
}

.check-mark {
  color: #ffffff;
  font-size: 24rpx;
  font-weight: 700;
}

.mail-avatar {
  position: relative;
  width: 76rpx;
  height: 76rpx;
  border-radius: 20rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 4rpx;
}

.avatar-char {
  color: #ffffff;
  font-size: 32rpx;
  font-weight: 700;
}

.unread-dot {
  position: absolute;
  top: -4rpx;
  right: -4rpx;
  width: 18rpx;
  height: 18rpx;
  border-radius: 999rpx;
  background-color: var(--xi-primary);
  border: 3rpx solid var(--xi-surface);
}

.mail-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}

.mail-row-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.mail-sender-wrap {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.mail-sender {
  font-size: 29rpx;
  font-weight: 600;
  color: var(--xi-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mail-time {
  font-size: 22rpx;
  color: var(--xi-text-3);
  flex-shrink: 0;
}

.mail-row-mid {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.mail-subject {
  flex: 1;
  min-width: 0;
  font-size: 27rpx;
  color: var(--xi-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.is-unread .mail-subject {
  font-weight: 700;
}

.star-btn {
  padding: 4rpx 6rpx;
  flex-shrink: 0;
}

.star-icon {
  font-size: 34rpx;
  color: var(--xi-text-3);

  &.active {
    color: #f59e0b;
  }
}

.mail-snippet {
  overflow: hidden;
}

.snippet-text {
  font-size: 24rpx;
  color: var(--xi-text-2);
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.mail-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10rpx;
  margin-top: 4rpx;
}

.mini-tag {
  padding: 2rpx 12rpx;
  border-radius: 8rpx;
  font-size: 20rpx;
  font-weight: 600;

  &.success {
    background-color: var(--xi-success-soft);
    color: var(--xi-success);
  }
  &.warning {
    background-color: var(--xi-warning-soft);
    color: var(--xi-warning);
  }
  &.danger {
    background-color: var(--xi-danger-soft);
    color: var(--xi-danger);
  }
  &.muted {
    background-color: var(--xi-surface-2);
    color: var(--xi-text-2);
  }
}

.code-pill {
  padding: 4rpx 14rpx;
  border-radius: 999rpx;
  background-color: var(--xi-primary-soft);
  color: var(--xi-primary);
  border: 1px solid var(--xi-primary-border);
  font-size: 22rpx;
  font-weight: 700;
}

.att-pill,
.to-pill,
.user-pill {
  font-size: 21rpx;
  color: var(--xi-text-3);
  max-width: 320rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
