<template>
  <view :class="['xi-page', themeClass]">
    <XiNavBar :title="$t('sent')" :subtitle="currentAccountEmail">
      <template #right>
        <text class="nav-refresh" @tap="refreshList">{{ $t('refresh') }}</text>
      </template>
    </XiNavBar>

    <MailSearchBar v-model="emailStore.sentSearch" :options="searchOptions" @search="refreshList" />

    <view v-if="!canSend" class="xi-empty">
      <text>{{ $t('unauthorized') }}</text>
    </view>

    <view v-else-if="firstLoading" class="loading-box">
      <text>{{ $t('loadingMailContent') }}</text>
    </view>

    <view v-else-if="list.length === 0" class="xi-empty">
      <text class="empty-icon">✉</text>
      <text>{{ $t('noMessagesFound') }}</text>
    </view>

    <view v-else>
      <MailListItem
        v-for="item in list"
        :key="item.emailId"
        :item="item"
        type="send"
        :show-star="true"
        :show-status="true"
        @open="openDetail"
        @toggle-star="onToggleStar"
      />
      <view class="list-footer">
        <text v-if="loadingMore">{{ $t('loadingMoreEmails') }}</text>
        <text v-else-if="noMore">{{ $t('noMoreData') }}</text>
        <text v-else class="load-link" @tap="loadMore">{{ $t('loadMoreEmails') }}</text>
      </view>
    </view>

    <view v-if="canSend" class="xi-fab" @tap="openCompose">
      <text>✎</text>
    </view>
  </view>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { onShow, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app'
import { useI18n } from 'vue-i18n'
import XiNavBar from '@/components/XiNavBar.vue'
import MailSearchBar from '@/components/MailSearchBar.vue'
import MailListItem from '@/components/MailListItem.vue'
import { emailList, starAdd, starCancel } from '@/api/email.js'
import { useEmailStore } from '@/stores/email.js'
import { useAccountStore } from '@/stores/account.js'
import { useSettingStore } from '@/stores/setting.js'
import { useUserStore } from '@/stores/user.js'
import { buildThemeClass } from '@/utils/appearance.js'
import { ensureAppReady } from '@/utils/app-init.js'

const { t } = useI18n()
const emailStore = useEmailStore()
const accountStore = useAccountStore()
const settingStore = useSettingStore()
const userStore = useUserStore()

const themeClass = computed(() => buildThemeClass(settingStore.activeColorTheme, settingStore.dark))
const currentAccountEmail = computed(() => accountStore.currentAccount?.email || userStore.user?.email || '')
const canSend = computed(() => userStore.hasPerm('email:send'))

const searchOptions = computed(() => [
  { label: t('subject'), type: 'subject' },
  { label: t('searchSummaryContent'), type: 'content' },
  { label: t('searchRecipientAddress'), type: 'recipientAddress' },
])

const list = ref([])
const firstLoading = ref(true)
const loadingMore = ref(false)
const noMore = ref(false)
const PAGE_SIZE = 30

onShow(async () => {
  const ok = await ensureAppReady({ requireAuth: true })
  if (!ok || !canSend.value) return
  await refreshList()
})

onPullDownRefresh(async () => {
  await refreshList()
  uni.stopPullDownRefresh()
})

onReachBottom(() => {
  loadMore()
})

watch(
  () => [accountStore.currentAccountId, emailStore.lastSentTs],
  () => {
    if (canSend.value) refreshList()
  }
)

watch(
  () => emailStore.lastDeletedIds.ts,
  () => {
    const delSet = new Set(emailStore.lastDeletedIds.ids)
    list.value = list.value.filter((i) => !delSet.has(i.emailId))
  }
)

async function refreshList() {
  firstLoading.value = list.value.length === 0
  noMore.value = false
  try {
    const accountId = accountStore.currentAccountId || userStore.user?.account?.accountId || 0
    const allReceive = accountStore.currentAccount?.allReceive || 0
    const data = await emailStore.fetchTwoPhase((full) =>
      emailList(accountId, allReceive, 0, 0, PAGE_SIZE, 1, full, emailStore.sentSearch)
    )
    list.value = data?.list || []
    noMore.value = list.value.length < PAGE_SIZE
  } finally {
    firstLoading.value = false
  }
}

async function loadMore() {
  if (loadingMore.value || noMore.value || !list.value.length) return
  loadingMore.value = true
  try {
    const accountId = accountStore.currentAccountId || userStore.user?.account?.accountId || 0
    const allReceive = accountStore.currentAccount?.allReceive || 0
    const lastId = list.value[list.value.length - 1].emailId
    const data = await emailStore.fetchTwoPhase((full) =>
      emailList(accountId, allReceive, lastId, 0, PAGE_SIZE, 1, full, emailStore.sentSearch)
    )
    const items = data?.list || []
    list.value.push(...items)
    noMore.value = items.length < PAGE_SIZE
  } finally {
    loadingMore.value = false
  }
}

function openDetail(item) {
  emailStore.openDetail(item, {
    delType: 'logic',
    showStar: true,
    showReply: true,
    showUnread: false,
    mailbox: 'sent',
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

function openCompose() {
  uni.navigateTo({ url: '/pages/compose/index' })
}
</script>

<style lang="scss" scoped>
.nav-refresh {
  font-size: 25rpx;
  color: var(--xi-primary);
  font-weight: 600;
}

.loading-box {
  padding: 120rpx 0;
  text-align: center;
  color: var(--xi-text-3);
}

.empty-icon {
  font-size: 76rpx;
}

.list-footer {
  padding: 36rpx 0 120rpx;
  text-align: center;
  font-size: 24rpx;
  color: var(--xi-text-3);
}

.load-link {
  color: var(--xi-primary);
  font-weight: 600;
}
</style>
