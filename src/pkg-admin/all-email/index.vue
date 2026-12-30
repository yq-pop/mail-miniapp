<template>
  <view :class="['xi-page', themeClass]">
    <XiNavBar :title="$t('allMail')" :show-back="true">
      <template #right>
        <view class="ws-dot" :class="'ws-' + wsStatus" />
        <text class="nav-act" @tap="showBatchModal = true">{{ $t('clearEmail') }}</text>
        <text class="nav-act" @tap="toggleSelect">{{ selectMode ? $t('cancel') : '多选' }}</text>
      </template>
    </XiNavBar>

    <MailSearchBar
      v-model="emailStore.allEmailSearch"
      :options="searchOptions"
      :show-status="true"
      @search="refreshList"
    />

    <view v-if="selectMode" class="batch-bar">
      <text class="batch-info" @tap="toggleSelectAll">
        {{ allSelected ? '取消全选' : '全选' }} ({{ selectedIds.length }})
      </text>
      <view class="xi-btn xi-btn-danger xi-btn-sm" @tap="deleteSelected">物理删除</view>
    </view>

    <view class="sub-bar">
      <text class="sub-text">{{ $t('emailCount', { total }) }}</text>
      <view class="sub-right">
        <text class="sub-link" @tap="toggleTimeSort">{{ timeSort === 0 ? '最新优先 ↓' : '最早优先 ↑' }}</text>
        <text class="sub-link" @tap="refreshList">{{ $t('refresh') }}</text>
      </view>
    </view>

    <view v-if="firstLoading" class="loading-box">
      <text>{{ $t('loadingMailContent') }}</text>
    </view>

    <view v-else-if="list.length === 0" class="xi-empty">
      <text>{{ $t('noMessagesFound') }}</text>
    </view>

    <view v-else>
      <MailListItem
        v-for="item in list"
        :key="item.emailId"
        :item="item"
        type="all-email"
        :show-star="false"
        :show-status="true"
        :show-user-info="true"
        :select-mode="selectMode"
        :selected="selectedIds.includes(item.emailId)"
        @open="openDetail"
        @toggle-select="toggleItem"
        @longpress="enterSelect"
      />
      <view class="list-footer">
        <text v-if="loadingMore">{{ $t('loadingMoreEmails') }}</text>
        <text v-else-if="noMore">{{ $t('noMoreData') }}</text>
        <text v-else class="load-link" @tap="loadMore">{{ $t('loadMoreEmails') }}</text>
      </view>
    </view>

    <!-- 批量条件清理弹窗 -->
    <view v-if="showBatchModal" class="xi-modal-mask" @tap="showBatchModal = false">
      <view class="xi-modal-card" @tap.stop>
        <view class="xi-modal-header">
          <text>{{ $t('clearEmail') }}</text>
          <text @tap="showBatchModal = false">✕</text>
        </view>
        <view class="xi-modal-body clear-form">
          <input v-model="clearForm.sendName" class="xi-input" :placeholder="$t('sender')" />
          <input v-model="clearForm.subject" class="xi-input" :placeholder="$t('subject')" />
          <input v-model="clearForm.sendEmail" class="xi-input" :placeholder="$t('sendEmailAddress')" />
          <input v-model="clearForm.toEmail" class="xi-input" :placeholder="$t('toEmail')" />
          <view class="date-row">
            <picker mode="date" :value="clearForm.startDate" @change="clearForm.startDate = $event.detail.value">
              <view class="date-chip">{{ clearForm.startDate || '开始日期' }}</view>
            </picker>
            <text>-</text>
            <picker mode="date" :value="clearForm.endDate" @change="clearForm.endDate = $event.detail.value">
              <view class="date-chip">{{ clearForm.endDate || '结束日期' }}</view>
            </picker>
          </view>
          <view class="match-row">
            <view
              v-for="m in matchTypes"
              :key="m.value"
              class="match-chip"
              :class="{ active: clearForm.type === m.value }"
              @tap="clearForm.type = m.value"
            >
              {{ m.label }}
            </view>
          </view>
        </view>
        <view class="xi-modal-footer">
          <view class="xi-btn xi-btn-sm" @tap="showBatchModal = false">{{ $t('cancel') }}</view>
          <view class="xi-btn xi-btn-danger xi-btn-sm" @tap="submitBatchClear">{{ $t('clear') }}</view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { onShow, onHide, onUnload, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app'
import { useI18n } from 'vue-i18n'
import XiNavBar from '@/components/XiNavBar.vue'
import MailSearchBar from '@/components/MailSearchBar.vue'
import MailListItem from '@/components/MailListItem.vue'
import { allEmailList, allEmailDelete, allEmailBatchDelete, allEmailLatest } from '@/api/admin.js'
import { useEmailStore } from '@/stores/email.js'
import { useSettingStore } from '@/stores/setting.js'
import { allEmailWs, isAutoRefreshEnabled } from '@/utils/ws.js'
import { buildThemeClass } from '@/utils/appearance.js'
import { toUtc, sleep } from '@/utils/day.js'
import { ensureAppReady, showConfirm, showToast } from '@/utils/app-init.js'

const { t } = useI18n()
const emailStore = useEmailStore()
const settingStore = useSettingStore()

const themeClass = computed(() => buildThemeClass(settingStore.activeColorTheme, settingStore.dark))
const searchOptions = computed(() => [
  { label: t('subject'), type: 'subject' },
  { label: t('sender'), type: 'sender' },
  { label: t('searchSenderAddress'), type: 'senderAddress' },
  { label: t('user'), type: 'user' },
  { label: t('selectEmail'), type: 'account' },
])

const matchTypes = computed(() => [
  { label: t('equal'), value: 'eq' },
  { label: t('leading'), value: 'left' },
  { label: t('include'), value: 'include' },
])

const list = ref([])
const total = ref(0)
const latestEmail = ref(null)
const timeSort = ref(0)
const firstLoading = ref(true)
const loadingMore = ref(false)
const noMore = ref(false)
const selectMode = ref(false)
const selectedIds = ref([])
const wsStatus = ref('idle')
const showBatchModal = ref(false)
const existIds = new Set()
let pullTimer = null
const PAGE_SIZE = 30

const clearForm = reactive({
  sendName: '',
  subject: '',
  sendEmail: '',
  toEmail: '',
  startDate: '',
  endDate: '',
  type: 'eq',
})

const allSelected = computed(() => list.value.length > 0 && selectedIds.value.length === list.value.length)

onShow(async () => {
  const ok = await ensureAppReady({ requireAuth: true })
  if (!ok) return
  if (list.value.length === 0) await refreshList()
  startWs()
})

onHide(() => stopWs())
onUnload(() => stopWs())
onPullDownRefresh(async () => {
  await refreshList()
  uni.stopPullDownRefresh()
})
onReachBottom(() => loadMore())

watch(
  () => emailStore.lastDeletedIds.ts,
  () => {
    const delSet = new Set(emailStore.lastDeletedIds.ids)
    list.value = list.value.filter((i) => !delSet.has(i.emailId))
    total.value = Math.max(0, total.value - delSet.size)
  }
)

function startWs() {
  allEmailWs.start({
    isEnabled: () => isAutoRefreshEnabled(settingStore.settings.autoRefresh),
    onStatusChange: (s) => {
      wsStatus.value = s
    },
    onMessage: () => schedulePull(),
    onReconnect: () => schedulePull(),
  })
}

function stopWs() {
  if (pullTimer) {
    clearTimeout(pullTimer)
    pullTimer = null
  }
  allEmailWs.stop()
}

function schedulePull() {
  if (pullTimer) clearTimeout(pullTimer)
  pullTimer = setTimeout(() => {
    pullTimer = null
    pullLatest()
  }, 150)
}

async function pullLatest() {
  const sp = emailStore.allEmailSearch
  if (sp.text || sp.startDate || sp.endDate || (sp.status && sp.status !== 'all' && sp.status !== 'receive')) {
    return
  }
  const latestId = latestEmail.value?.emailId
  if (latestId === undefined || firstLoading.value) return
  try {
    const incoming = (await allEmailLatest(latestId)) || []
    if (!incoming.length) return
    emailStore.applyFullList(incoming)
    for (const item of incoming) {
      if (!existIds.has(item.emailId)) {
        existIds.add(item.emailId)
        list.value.unshift(item)
        total.value += 1
        latestEmail.value = item
        await sleep(30)
      }
    }
  } catch {
    // 忽略实时拉取异常
  }
}

async function fetchPage(cursorId = 0, reset = false) {
  const sp = emailStore.allEmailSearch
  const data = await emailStore.fetchTwoPhase((full) =>
    allEmailList({
      emailId: cursorId,
      size: PAGE_SIZE,
      full,
      timeSort: timeSort.value,
      type: sp.status || 'all',
      text: sp.text,
      searchType: sp.type,
      startDate: sp.startDate,
      endDate: sp.endDate,
    })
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
    allEmailWs.retryNow()
  } finally {
    firstLoading.value = false
  }
}

async function loadMore() {
  if (loadingMore.value || noMore.value || !list.value.length) return
  loadingMore.value = true
  try {
    const lastId = list.value[list.value.length - 1].emailId
    await fetchPage(lastId, false)
  } finally {
    loadingMore.value = false
  }
}

function toggleTimeSort() {
  timeSort.value = timeSort.value === 0 ? 1 : 0
  refreshList()
}

function openDetail(item) {
  if (selectMode.value) {
    toggleItem(item)
    return
  }
  emailStore.openDetail(item, {
    delType: 'physics',
    showStar: false,
    showReply: false,
    showUnread: false,
    mailbox: 'all-mail',
  })
  uni.navigateTo({ url: '/pages/detail/index' })
}

function toggleSelect() {
  selectMode.value = !selectMode.value
  selectedIds.value = []
}

function enterSelect(item) {
  selectMode.value = true
  if (!selectedIds.value.includes(item.emailId)) selectedIds.value.push(item.emailId)
}

function toggleItem(item) {
  const idx = selectedIds.value.indexOf(item.emailId)
  if (idx >= 0) selectedIds.value.splice(idx, 1)
  else selectedIds.value.push(item.emailId)
}

function toggleSelectAll() {
  selectedIds.value = allSelected.value ? [] : list.value.map((i) => i.emailId)
}

async function deleteSelected() {
  if (!selectedIds.value.length) return
  const ok = await showConfirm(t('delEmailsConfirm'))
  if (!ok) return
  const ids = [...selectedIds.value]
  await allEmailDelete(ids)
  emailStore.notifyDeleted(ids)
  showToast(t('delSuccessMsg'), 'success')
  selectMode.value = false
  selectedIds.value = []
}

async function submitBatchClear() {
  const { sendName, subject, sendEmail, toEmail, startDate, endDate, type } = clearForm
  if (!sendName && !subject && !sendEmail && !toEmail && !startDate && !endDate) {
    showBatchModal.value = false
    return
  }
  const ok = await showConfirm(t('delAllConfirm'), t('warning'))
  if (!ok) return
  const payload = {
    sendName,
    subject,
    sendEmail,
    toEmail,
    type,
    startTime: startDate ? toUtc(startDate).format('YYYY-MM-DD HH:mm:ss') : '',
    endTime: endDate ? toUtc(endDate).add(1, 'day').format('YYYY-MM-DD HH:mm:ss') : '',
  }
  await allEmailBatchDelete(payload)
  showBatchModal.value = false
  clearForm.sendName = ''
  clearForm.subject = ''
  clearForm.sendEmail = ''
  clearForm.toEmail = ''
  clearForm.startDate = ''
  clearForm.endDate = ''
  showToast(t('clearSuccess'), 'success')
  refreshList()
}
</script>

<style lang="scss" scoped>
.nav-act {
  font-size: 24rpx;
  color: var(--xi-primary);
  font-weight: 600;
  padding: 6rpx 10rpx;
}

.ws-dot {
  width: 14rpx;
  height: 14rpx;
  border-radius: 999rpx;
  background-color: var(--xi-text-3);
  &.ws-open {
    background-color: var(--xi-success);
  }
}

.batch-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 14rpx 24rpx;
  background-color: var(--xi-danger-soft);
}

.batch-info {
  font-size: 25rpx;
  color: var(--xi-danger);
  font-weight: 600;
}

.sub-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 14rpx 24rpx;
  border-bottom: 1px solid var(--xi-border-light);
}

.sub-text {
  font-size: 22rpx;
  color: var(--xi-text-3);
}

.sub-right {
  display: flex;
  gap: 18rpx;
}

.sub-link {
  font-size: 23rpx;
  color: var(--xi-primary);
  font-weight: 600;
}

.loading-box {
  padding: 100rpx 0;
  text-align: center;
  color: var(--xi-text-3);
}

.list-footer {
  padding: 36rpx 0 80rpx;
  text-align: center;
  font-size: 24rpx;
  color: var(--xi-text-3);
}

.load-link {
  color: var(--xi-primary);
  font-weight: 600;
}

.clear-form {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.date-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.date-chip {
  padding: 12rpx 20rpx;
  border-radius: 12rpx;
  background-color: var(--xi-surface-2);
  border: 1px solid var(--xi-border);
  font-size: 24rpx;
}

.match-row {
  display: flex;
  gap: 12rpx;
}

.match-chip {
  flex: 1;
  text-align: center;
  padding: 12rpx 0;
  border-radius: 12rpx;
  background-color: var(--xi-surface-2);
  border: 1px solid var(--xi-border);
  font-size: 24rpx;

  &.active {
    background-color: var(--xi-primary-soft);
    border-color: var(--xi-primary-border);
    color: var(--xi-primary);
    font-weight: 700;
  }
}
</style>
