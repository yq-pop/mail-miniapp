<template>
  <view :class="['xi-page', themeClass]">
    <XiNavBar :title="$t('message')" :show-back="true">
      <template #right>
        <view class="icon-btn" @tap="manualTranslateOpen = !manualTranslateOpen">
          <text>译</text>
        </view>
        <view v-if="showStar" class="icon-btn" @tap="toggleStar">
          <text :class="{ 'star-on': email.isStar }">{{ email.isStar ? '★' : '☆' }}</text>
        </view>
        <view class="icon-btn danger" @tap="handleDelete">
          <text>删</text>
        </view>
      </template>
    </XiNavBar>

    <view v-if="!email || !email.emailId" class="xi-empty">
      <text>{{ $t('noMessagesFound') }}</text>
    </view>

    <view v-else class="detail-body xi-safe-bottom">
      <!-- 标题区 -->
      <view class="subject-block">
        <text class="subject-text" :selectable="true">
          {{ displaySubject }}
        </text>
        <view v-if="email.verifyCode" class="code-banner" @tap="copyText(email.verifyCode, $t('copySuccessMsg'))">
          <text class="code-label">{{ $t('codeLabel') }}{{ email.verifyCode }}</text>
          <text class="code-copy">{{ $t('copyCode') }}</text>
        </view>
      </view>

      <!-- 发件人 / 收件人 / 抄送 / 时间 -->
      <view class="meta-card xi-card">
        <view class="meta-row">
          <text class="meta-label">{{ $t('from') }}</text>
          <view class="meta-val-wrap" @tap="copyText(email.sendEmail, $t('copySuccessMsg'))">
            <text class="meta-name">{{ email.name }}</text>
            <text class="meta-email">&lt;{{ email.sendEmail }}&gt;</text>
            <text v-if="sentViaEmail" class="xi-tag">{{ $t('sentViaTag') }}: {{ sentViaEmail }}</text>
          </view>
        </view>

        <view class="meta-row">
          <text class="meta-label">{{ $t('recipient') }}</text>
          <view class="meta-val-wrap">
            <text
              v-for="(addr, idx) in receiveAddresses"
              :key="addr + idx"
              class="meta-addr"
              @tap="copyText(addr, $t('copySuccessMsg'))"
            >
              {{ addr }}
            </text>
          </view>
        </view>

        <view v-if="ccAddresses.length" class="meta-row">
          <text class="meta-label">{{ $t('cc') }}</text>
          <view class="meta-val-wrap">
            <text
              v-for="(addr, idx) in ccAddresses"
              :key="addr + idx"
              class="meta-addr"
              @tap="copyText(addr, $t('copySuccessMsg'))"
            >
              {{ addr }}
            </text>
          </view>
        </view>

        <view class="meta-row">
          <text class="meta-label">{{ $t('date') }}</text>
          <text class="meta-time">{{ formattedDate }}</text>
        </view>

        <view v-if="statusNotice" :class="['status-alert', statusNotice.tone]">
          <text>{{ statusNotice.text }}</text>
        </view>
      </view>

      <!-- 邮件全文翻译条 -->
      <MailTranslationBar :email="email" :manual-open="manualTranslateOpen" @update:state="onTranslationState" />

      <!-- 正文渲染 -->
      <view class="body-card xi-card">
        <view v-if="isBodyPending" class="body-loading">
          <text>{{ $t('loadingMailContent') }}</text>
        </view>
        <EmailHtmlView
          v-else
          :html="activeHtml"
          :text="activeText"
          :email-id="email.emailId"
        />
      </view>

      <!-- 附件列表 -->
      <view v-if="email.attList && email.attList.length" class="att-card xi-card">
        <view class="att-header">
          <text class="att-title">{{ $t('attachments') }}</text>
          <text class="att-count">{{ $t('attCount', { total: email.attList.length }) }}</text>
        </view>
        <view class="att-list">
          <view v-for="att in email.attList" :key="att.attId || att.key" class="att-item">
            <view class="att-info" @tap="openAttachment(att)">
              <text class="att-name">{{ att.filename }}</text>
              <text class="att-size">{{ formatBytes(att.size) }}</text>
            </view>
            <view class="att-actions">
              <view v-if="isImageFile(att.filename)" class="xi-btn xi-btn-sm" @tap="previewAttImage(att)">
                {{ $t('preview') }}
              </view>
              <view class="xi-btn xi-btn-primary xi-btn-sm" @tap="openAttachment(att)">下载</view>
            </view>
          </view>
        </view>
      </view>

      <!-- 底部操作条：回复 / 转发 / 导出文本 -->
      <view class="bottom-bar">
        <view v-if="showReply && canSend" class="xi-btn xi-btn-primary bar-btn" @tap="openReply">
          {{ $t('reply') }}
        </view>
        <view v-if="showReply && canSend" class="xi-btn bar-btn" @tap="openForward">
          {{ $t('forward') }}
        </view>
        <view class="xi-btn bar-btn" @tap="exportPlainText">
          {{ $t('exportMail') }}
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useI18n } from 'vue-i18n'
import XiNavBar from '@/components/XiNavBar.vue'
import EmailHtmlView from '@/components/EmailHtmlView.vue'
import MailTranslationBar from '@/components/MailTranslationBar.vue'
import { emailDelete, emailRead, starAdd, starCancel } from '@/api/email.js'
import { allEmailDelete } from '@/api/admin.js'
import { useEmailStore } from '@/stores/email.js'
import { useSettingStore } from '@/stores/setting.js'
import { useUserStore } from '@/stores/user.js'
import { useDraftStore } from '@/stores/draft.js'
import { formatDetailDate } from '@/utils/day.js'
import { cvtR2Url, parseAddressList, stripHtmlToText } from '@/utils/email-html.js'
import { formatBytes, isImageFile } from '@/utils/verify.js'
import { buildThemeClass } from '@/utils/appearance.js'
import { copyText, showConfirm, showToast } from '@/utils/app-init.js'
import { EmailUnreadEnum } from '@/enums/index.js'

const { t } = useI18n()
const emailStore = useEmailStore()
const settingStore = useSettingStore()
const userStore = useUserStore()
const draftStore = useDraftStore()

const manualTranslateOpen = ref(false)
const transState = ref({
  showing: false,
  subject: '',
  html: '',
  text: '',
})

const themeClass = computed(() => buildThemeClass(settingStore.activeColorTheme, settingStore.dark))
const email = computed(() => {
  const cur = emailStore.contentData.email
  if (cur?.emailId && emailStore.detailMap[cur.emailId]) {
    return emailStore.detailMap[cur.emailId]
  }
  return cur || {}
})

const showStar = computed(() => emailStore.contentData.showStar !== false)
const showReply = computed(() => emailStore.contentData.showReply !== false)
const canSend = computed(() => userStore.hasPerm('email:send') && settingStore.settings.send === 0)

const isBodyPending = computed(() => {
  const cur = email.value
  if (!cur?.emailId) return false
  if (emailStore.detailMap[cur.emailId]) return false
  return !cur.content && !cur.text
})

const displaySubject = computed(() => {
  if (transState.value.showing && transState.value.subject) return transState.value.subject
  return email.value.subject || `(${t('noSubject')})`
})

const activeHtml = computed(() =>
  transState.value.showing ? transState.value.html : email.value.content || ''
)

const activeText = computed(() =>
  transState.value.showing ? transState.value.text || email.value.text || '' : email.value.text || ''
)

const receiveAddresses = computed(() => parseAddressList(email.value.recipient))
const ccAddresses = computed(() => parseAddressList(email.value.cc))
const formattedDate = computed(() => formatDetailDate(email.value.createTime, settingStore.lang))

const sentViaEmail = computed(() => {
  const raw = String(email.value.senderEmail || '').trim()
  if (!raw) return ''
  const matched = raw.match(/<([^>]+)>/)
  const addr = (matched ? matched[1] : raw).trim()
  if (!addr || addr.toLowerCase() === String(email.value.sendEmail || '').trim().toLowerCase()) {
    return ''
  }
  return addr
})

const statusNotice = computed(() => {
  const s = email.value.status
  if (s === 3) {
    let msg = t('bounced')
    try {
      msg = JSON.parse(email.value.message)?.message || msg
    } catch {
      if (email.value.message) msg = String(email.value.message)
    }
    return { tone: 'danger', text: msg }
  }
  if (s === 4) return { tone: 'warning', text: t('complained') }
  if (s === 5) return { tone: 'warning', text: t('delayed') }
  return null
})

function tryMarkRead() {
  if (!emailStore.contentData.showUnread) return
  const cur = email.value
  if (!cur?.emailId || cur.unread !== EmailUnreadEnum.UNREAD) return
  if (!cur.content && !cur.text && !emailStore.detailMap[cur.emailId]) return
  emailStore.notifyRead(cur.emailId)
  emailRead([cur.emailId]).catch(() => {})
}

onShow(() => {
  tryMarkRead()
})

watch(
  () => [email.value?.emailId, email.value?.content, email.value?.text],
  () => tryMarkRead()
)

function onTranslationState(state) {
  transState.value = state
}

async function toggleStar() {
  const cur = email.value
  if (!cur?.emailId) return
  const next = cur.isStar ? 0 : 1
  emailStore.notifyStar(cur.emailId, next)
  try {
    if (next) await starAdd(cur.emailId)
    else await starCancel(cur.emailId)
  } catch {
    emailStore.notifyStar(cur.emailId, next ? 0 : 1)
  }
}

async function handleDelete() {
  const cur = email.value
  if (!cur?.emailId) return
  const ok = await showConfirm(t('delOneEmailConfirm'))
  if (!ok) return
  if (emailStore.contentData.delType === 'physics') {
    await allEmailDelete([cur.emailId])
  } else {
    await emailDelete([cur.emailId])
  }
  emailStore.notifyDeleted([cur.emailId])
  showToast(t('delSuccessMsg'), 'success')
  uni.navigateBack()
}

function openReply() {
  const cur = email.value
  draftStore.setPendingCompose({
    mode: 'reply',
    email: cur,
  })
  uni.navigateTo({ url: '/pages/compose/index' })
}

function openForward() {
  const cur = email.value
  draftStore.setPendingCompose({
    mode: 'forward',
    email: cur,
  })
  uni.navigateTo({ url: '/pages/compose/index' })
}

function previewAttImage(att) {
  const url = cvtR2Url(att.key, settingStore.settings.r2Domain)
  uni.previewImage({ urls: [url] })
}

function openAttachment(att) {
  const url = cvtR2Url(att.key, settingStore.settings.r2Domain)
  // #ifdef H5
  window.open(url, '_blank', 'noopener,noreferrer')
  // #endif
  // #ifndef H5
  if (isImageFile(att.filename)) {
    uni.previewImage({ urls: [url] })
    return
  }
  uni.showLoading({ title: '下载中...' })
  uni.downloadFile({
    url,
    success(res) {
      if (res.statusCode === 200) {
        uni.openDocument({
          filePath: res.tempFilePath,
          showMenu: true,
          fail() {
            copyText(url, '已复制下载链接')
          },
        })
      } else {
        copyText(url, '已复制下载链接')
      }
    },
    fail() {
      copyText(url, '已复制下载链接')
    },
    complete() {
      uni.hideLoading()
    },
  })
  // #endif
}

function exportPlainText() {
  const cur = email.value
  const contentText = activeText.value || stripHtmlToText(activeHtml.value)
  const snapshot = [
    `${t('subject')}: ${displaySubject.value}`,
    `${t('from')}: ${cur.name || ''} <${cur.sendEmail || ''}>`,
    `${t('recipient')}: ${receiveAddresses.value.join(', ')}`,
    ccAddresses.value.length ? `${t('cc')}: ${ccAddresses.value.join(', ')}` : '',
    `${t('date')}: ${formattedDate.value}`,
    '',
    contentText,
  ]
    .filter(Boolean)
    .join('\n')

  // #ifdef H5
  const blob = new Blob([snapshot], { type: 'text/plain;charset=utf-8' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `${(cur.subject || 'mail').replace(/[\\/:*?"<>|]/g, '_')}.txt`
  link.click()
  URL.revokeObjectURL(link.href)
  showToast(t('exportSuccess'), 'success')
  // #endif
  // #ifndef H5
  copyText(snapshot, '已复制邮件全文内容')
  // #endif
}
</script>

<style lang="scss" scoped>
.icon-btn {
  width: 60rpx;
  height: 60rpx;
  border-radius: 14rpx;
  background-color: var(--xi-surface-2);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28rpx;
  color: var(--xi-text);
  font-weight: 600;

  &.danger {
    color: var(--xi-danger);
    background-color: var(--xi-danger-soft);
  }
}

.star-on {
  color: #f59e0b;
}

.detail-body {
  padding: 24rpx;
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.subject-block {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}

.subject-text {
  font-size: 36rpx;
  font-weight: 800;
  color: var(--xi-text);
  line-height: 1.38;
}

.code-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16rpx 22rpx;
  border-radius: 16rpx;
  background-color: var(--xi-primary-soft);
  border: 1px solid var(--xi-primary-border);
}

.code-label {
  font-size: 28rpx;
  font-weight: 700;
  color: var(--xi-primary);
}

.code-copy {
  font-size: 24rpx;
  font-weight: 600;
  color: #ffffff;
  background: var(--xi-gradient);
  padding: 8rpx 20rpx;
  border-radius: 999rpx;
}

.meta-card {
  padding: 22rpx 24rpx;
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}

.meta-row {
  display: flex;
  align-items: flex-start;
  gap: 14rpx;
  font-size: 25rpx;
}

.meta-label {
  width: 96rpx;
  flex-shrink: 0;
  color: var(--xi-text-3);
}

.meta-val-wrap {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
  align-items: center;
}

.meta-name {
  font-weight: 700;
  color: var(--xi-text);
}

.meta-email,
.meta-addr {
  color: var(--xi-primary);
  word-break: break-all;
}

.meta-time {
  color: var(--xi-text-2);
}

.status-alert {
  padding: 14rpx 18rpx;
  border-radius: 12rpx;
  font-size: 24rpx;

  &.danger {
    background-color: var(--xi-danger-soft);
    color: var(--xi-danger);
  }
  &.warning {
    background-color: var(--xi-warning-soft);
    color: var(--xi-warning);
  }
}

.body-card {
  padding: 26rpx 24rpx;
  min-height: 220rpx;
}

.body-loading {
  padding: 60rpx 0;
  text-align: center;
  color: var(--xi-text-3);
  font-size: 26rpx;
}

.att-card {
  padding: 22rpx 24rpx;
}

.att-header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 16rpx;
}

.att-title {
  font-size: 28rpx;
  font-weight: 700;
}

.att-count {
  font-size: 24rpx;
  color: var(--xi-text-3);
}

.att-list {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}

.att-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  padding: 16rpx;
  border-radius: 14rpx;
  background-color: var(--xi-surface-2);
}

.att-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}

.att-name {
  font-size: 26rpx;
  font-weight: 600;
  color: var(--xi-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.att-size {
  font-size: 22rpx;
  color: var(--xi-text-3);
}

.att-actions {
  display: flex;
  gap: 10rpx;
  flex-shrink: 0;
}

.bottom-bar {
  display: flex;
  gap: 14rpx;
  padding-top: 12rpx;
}

.bar-btn {
  flex: 1;
}
</style>
