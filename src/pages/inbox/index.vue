<template>
  <view :class="['xi-page', themeClass]">
    <XiNavBar :title="$t('inbox')" :subtitle="currentAccountEmail">
      <template #left>
        <view class="nav-pill" @tap="openAccounts">
          <text class="nav-pill-text">{{ accountBadge }}</text>
        </view>
      </template>
      <template #right>
        <view class="ws-dot" :class="'ws-' + wsStatus" />
        <view class="nav-action" @tap="toggleSelectMode">
          <text>{{ selectMode ? $t('cancel') : '多选' }}</text>
        </view>
      </template>
    </XiNavBar>

    <MailSearchBar v-model="emailStore.inboxSearch" :options="searchOptions" @search="refreshList" />

    <!-- 多选批量操作栏 -->
    <view v-if="selectMode" class="batch-bar">
      <view class="batch-left" @tap="toggleSelectAll">
        <text>{{ allSelected ? '取消全选' : '全选' }} ({{ selectedIds.length }})</text>
      </view>
      <view class="batch-actions">
        <view class="xi-btn xi-btn-sm" @tap="batchMarkRead">{{ $t('markAsRead') }}</view>
        <view class="xi-btn xi-btn-danger xi-btn-sm" @tap="batchDelete">{{ $t('delete') }}</view>
      </view>
    </view>

    <!-- 快捷统计与状态栏 -->
    <view class="sub-toolbar">
      <view class="sub-left" @tap="openAccounts">
        <text class="account-chip">
          {{ accountStore.currentAccount.allReceive ? '📂 全部收取' : '✉ 当前邮箱' }}
          · {{ currentAccountEmail || $t('select') }}
        </text>
      </view>
      <view class="sub-right">
        <text class="total-text">{{ $t('emailCount', { total }) }}</text>
        <text class="refresh-link" @tap="refreshList">{{ $t('refresh') }}</text>
      </view>
    </view>

    <!-- 邮件列表 -->
    <view v-if="firstLoading" class="loading-box">
      <text class="loading-text">{{ $t('loadingMailContent') }}</text>
    </view>

    <view v-else-if="list.length === 0" class="xi-empty">
      <text class="empty-icon">📭</text>
      <text>{{ $t('noMessagesFound') }}</text>
    </view>

    <view v-else class="mail-list">
      <MailListItem
        v-for="item in list"
        :key="item.emailId"
        :item="item"
        type="inbox"
        :show-star="true"
        :show-unread="true"
        :select-mode="selectMode"
        :selected="selectedIds.includes(item.emailId)"
        @open="openDetail"
        @toggle-star="onToggleStar"
        @toggle-select="toggleSelectItem"
        @longpress="enterSelectWithItem"
      />

      <view class="list-footer">
        <text v-if="loadingMore">{{ $t('loadingMoreEmails') }}</text>
        <text v-else-if="noMore">{{ $t('noMoreData') }}</text>
        <text v-else class="load-more-btn" @tap="loadMore">{{ $t('loadMoreEmails') }}</text>
      </view>
    </view>

    <!-- 写信浮动按钮 -->
    <view v-if="canSend" class="xi-fab" @tap="openCompose">
      <text>✎</text>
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
import { computed, ref, watch } from 'vue'
import { onShow, onHide, onUnload, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app'
import { useI18n } from 'vue-i18n'
import XiNavBar from '@/components/XiNavBar.vue'
import MailSearchBar from '@/components/MailSearchBar.vue'
import MailListItem from '@/components/MailListItem.vue'
import NoticeModal from '@/components/NoticeModal.vue'
import { emailList, emailDelete, emailLatest, emailRead, starAdd, starCancel } from '@/api/email.js'
import { useEmailStore } from '@/stores/email.js'
import { useAccountStore } from '@/stores/account.js'
import { useSettingStore } from '@/stores/setting.js'
import { useUserStore } from '@/stores/user.js'
import { inboxWs, isAutoRefreshEnabled } from '@/utils/ws.js'
import { buildThemeClass } from '@/utils/appearance.js'
import { ensureAppReady, showConfirm, showToast } from '@/utils/app-init.js'
import { EmailUnreadEnum } from '@/enums/index.js'
import { sleep } from '@/utils/day.js'

const { t } = useI18n()
const emailStore = useEmailStore()
const accountStore = useAccountStore()
const settingStore = useSettingStore()
const userStore = useUserStore()

const list = ref([])
const total = ref(0)
const latestEmail = ref(null)
const firstLoading = ref(true)
const loadingMore = ref(false)
const noMore = ref(false)
const selectMode = ref(false)
const selectedIds = ref([])
const wsStatus = ref('idle')
const showNotice = ref(false)
let noticeShownOnce = false
let pullTimer = null
const existIds = new Set()

const PAGE_SIZE = 30
const themeClass = computed(() => buildThemeClass(settingStore.activeColorTheme, settingStore.dark))
const currentAccountEmail = computed(() => accountStore.currentAccount?.email || userStore.user?.email || '')
const accountBadge = computed(() => (accountStore.accounts.length > 1 ? `账号(${accountStore.accounts.length})` : '账号'))
const canSend = computed(() => userStore.hasPerm('email:send') && settingStore.settings.send === 0)
const allSelected = computed(() => list.value.length > 0 && selectedIds.value.length === list.value.length)

const searchOptions = computed(() => [
  { label: t('subject'), type: 'subject' },
  { label: t('searchSummaryContent'), type: 'content' },
  { label: t('sender'), type: 'sender' },
  { label: t('searchSenderAddress'), type: 'senderAddress' },
])

onShow(async () => {
  const ready = await ensureAppReady({ requireAuth: true })
  if (!ready) return
  if (!noticeShownOnce && settingStore.settings.notice === 0 && settingStore.settings.noticeContent) {
    noticeShownOnce = true
    showNotice.value = true
  }
  if (list.value.length === 0) {
    await refreshList()
  }
  startRealtime()
})

onHide(() => {
  stopRealtime()
})

onUnload(() => {
  stopRealtime()
})

onPullDownRefresh(async () => {
  await refreshList()
  uni.stopPullDownRefresh()
})

onReachBottom(() => {
  loadMore()
})

watch(
  () => accountStore.currentAccountId,
  () => {
    if (accountStore.currentAccountId) {
      refreshList()
    }
  }
)

watch(
  () => emailStore.lastStarChange.ts,
  () => {
    const { emailId, isStar } = emailStore.lastStarChange
    const target = list.value.find((e) => e.emailId === emailId)
    if (target) target.isStar = isStar
  }
)

watch(
  () => emailStore.lastDeletedIds.ts,
  () => {
    const delSet = new Set(emailStore.lastDeletedIds.ids)
    list.value = list.value.filter((e) => !delSet.has(e.emailId))
    total.value = Math.max(0, total.value - delSet.size)
  }
)

watch(
  () => emailStore.lastReadId.ts,
  () => {
    const target = list.value.find((e) => e.emailId === emailStore.lastReadId.emailId)
    if (target) target.unread = EmailUnreadEnum.READ
  }
)

function startRealtime() {
  inboxWs.start({
    isEnabled: () => isAutoRefreshEnabled(settingStore.settings.autoRefresh),
    onStatusChange: (st) => {
      wsStatus.value = st
    },
    onMessage: (event) => {
      const allReceive = accountStore.currentAccount?.allReceive
      if (
        !allReceive &&
        event?.accountId != null &&
        Number(event.accountId) !== Number(accountStore.currentAccountId)
      ) {
        return
      }
      schedulePullLatest()
    },
    onReconnect: () => schedulePullLatest(),
  })
}

function stopRealtime() {
  if (pullTimer) {
    clearTimeout(pullTimer)
    pullTimer = null
  }
  inboxWs.stop()
}

function schedulePullLatest() {
  if (pullTimer) clearTimeout(pullTimer)
  pullTimer = setTimeout(() => {
    pullTimer = null
    pullLatest()
  }, 150)
}

async function pullLatest() {
  const sp = emailStore.inboxSearch
  if (sp.text || sp.startDate || sp.endDate || firstLoading.value) return
  const latestId = latestEmail.value?.emailId
  const accountId = accountStore.currentAccountId
  const allReceive = accountStore.currentAccount?.allReceive || 0
  if (!accountId || latestId === undefined) return
  try {
    const incoming = (await emailLatest(latestId, accountId, allReceive)) || []
    if (!incoming.length) return
    if (accountId !== accountStore.currentAccountId) return
    emailStore.applyFullList(incoming)
    for (const mail of incoming) {
      if (!existIds.has(mail.emailId)) {
        existIds.add(mail.emailId)
        list.value.unshift(mail)
        total.value += 1
        latestEmail.value = mail
        await sleep(30)
      }
    }
  } catch (e) {
    if (e?.code === 401 || e?.code === 403) {
      settingStore.settings.autoRefresh = 1
      inboxWs.sync()
    }
  }
}

async function fetchPage(cursorId = 0, reset = false) {
  const accountId = accountStore.currentAccountId || userStore.user?.account?.accountId || 0
  const allReceive = accountStore.currentAccount?.allReceive || 0
  const data = await emailStore.fetchTwoPhase((full) =>
    emailList(accountId, allReceive, cursorId, 0, PAGE_SIZE, 0, full, emailStore.inboxSearch)
  )
  const items = data?.list || []
  if (reset) {
    list.value = items
    existIds.clear()
    items.forEach((i) => existIds.add(i.emailId))
    total.value = Number(data?.total ?? items.length)
    latestEmail.value = data?.latestEmail || items[0] || { emailId: 0 }
  } else {
    items.forEach((i) => {
      if (!existIds.has(i.emailId)) {
        existIds.add(i.emailId)
        list.value.push(i)
      }
    })
  }
  noMore.value = items.length < PAGE_SIZE
}

async function refreshList() {
  firstLoading.value = list.value.length === 0
  noMore.value = false
  selectedIds.value = []
  try {
    await fetchPage(0, true)
    inboxWs.retryNow()
  } finally {
    firstLoading.value = false
  }
}

async function loadMore() {
  if (loadingMore.value || noMore.value || firstLoading.value || list.value.length === 0) return
  loadingMore.value = true
  try {
    const lastId = list.value[list.value.length - 1]?.emailId || 0
    await fetchPage(lastId, false)
  } finally {
    loadingMore.value = false
  }
}

function openDetail(item) {
  if (selectMode.value) {
    toggleSelectItem(item)
    return
  }
  emailStore.openDetail(item, {
    delType: 'logic',
    showStar: true,
    showReply: true,
    showUnread: true,
    mailbox: 'inbox',
  })
  uni.navigateTo({ url: '/pages/detail/index' })
}

async function onToggleStar(item) {
  const next = item.isStar ? 0 : 1
  item.isStar = next
  try {
    if (next) await starAdd(item.emailId)
    else await starCancel(item.emailId)
    emailStore.notifyStar(item.emailId, next)
  } catch {
    item.isStar = next ? 0 : 1
  }
}

function toggleSelectMode() {
  selectMode.value = !selectMode.value
  selectedIds.value = []
}

function enterSelectWithItem(item) {
  selectMode.value = true
  if (!selectedIds.value.includes(item.emailId)) {
    selectedIds.value.push(item.emailId)
  }
}

function toggleSelectItem(item) {
  const idx = selectedIds.value.indexOf(item.emailId)
  if (idx >= 0) selectedIds.value.splice(idx, 1)
  else selectedIds.value.push(item.emailId)
}

function toggleSelectAll() {
  if (allSelected.value) {
    selectedIds.value = []
  } else {
    selectedIds.value = list.value.map((i) => i.emailId)
  }
}

async function batchMarkRead() {
  if (!selectedIds.value.length) return
  const ids = [...selectedIds.value]
  await emailRead(ids)
  ids.forEach((id) => {
    const item = list.value.find((e) => e.emailId === id)
    if (item) item.unread = EmailUnreadEnum.READ
    emailStore.notifyRead(id)
  })
  showToast(t('setSuccess'), 'success')
  selectMode.value = false
  selectedIds.value = []
}

async function batchDelete() {
  if (!selectedIds.value.length) return
  const ok = await showConfirm(t('delEmailsConfirm'))
  if (!ok) return
  const ids = [...selectedIds.value]
  await emailDelete(ids)
  emailStore.notifyDeleted(ids)
  showToast(t('delSuccessMsg'), 'success')
  selectMode.value = false
  selectedIds.value = []
}

function openAccounts() {
  uni.navigateTo({ url: '/pages/accounts/index' })
}

function openCompose() {
  uni.navigateTo({ url: '/pages/compose/index' })
}
</script>

<style lang="scss" scoped>
.nav-pill {
  padding: 8rpx 16rpx;
  border-radius: 999rpx;
  background-color: var(--xi-primary-soft);
  border: 1px solid var(--xi-primary-border);
}

.nav-pill-text {
  font-size: 22rpx;
  color: var(--xi-primary);
  font-weight: 600;
}

.nav-action {
  padding: 8rpx 14rpx;
  font-size: 25rpx;
  color: var(--xi-primary);
  font-weight: 600;
}

.ws-dot {
  width: 14rpx;
  height: 14rpx;
  border-radius: 999rpx;
  background-color: var(--xi-text-3);

  &.ws-open {
    background-color: var(--xi-success);
  }
  &.ws-connecting,
  &.ws-reconnecting {
    background-color: var(--xi-warning);
  }
}

.batch-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16rpx 24rpx;
  background-color: var(--xi-primary-soft);
  border-bottom: 1px solid var(--xi-primary-border);
}

.batch-left {
  font-size: 26rpx;
  font-weight: 600;
  color: var(--xi-primary);
}

.batch-actions {
  display: flex;
  gap: 12rpx;
}

.sub-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  padding: 14rpx 24rpx;
  background-color: var(--xi-bg);
  border-bottom: 1px solid var(--xi-border-light);
}

.sub-left {
  flex: 1;
  min-width: 0;
}

.account-chip {
  font-size: 23rpx;
  color: var(--xi-text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  display: block;
}

.sub-right {
  display: flex;
  align-items: center;
  gap: 16rpx;
  flex-shrink: 0;
}

.total-text {
  font-size: 22rpx;
  color: var(--xi-text-3);
}

.refresh-link {
  font-size: 23rpx;
  color: var(--xi-primary);
  font-weight: 600;
}

.loading-box {
  padding: 120rpx 0;
  text-align: center;
}

.loading-text {
  font-size: 26rpx;
  color: var(--xi-text-3);
}

.empty-icon {
  font-size: 80rpx;
}

.list-footer {
  padding: 36rpx 0 120rpx;
  text-align: center;
  font-size: 24rpx;
  color: var(--xi-text-3);
}

.load-more-btn {
  color: var(--xi-primary);
  font-weight: 600;
}
</style>
