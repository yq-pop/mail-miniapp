<template>
  <view :class="['xi-page', themeClass]">
    <XiNavBar :title="$t('starred')">
      <template #right>
        <text class="nav-refresh" @tap="refreshList">{{ $t('refresh') }}</text>
      </template>
    </XiNavBar>

    <view v-if="firstLoading" class="loading-box">
      <text>{{ $t('loadingMailContent') }}</text>
    </view>

    <view v-else-if="list.length === 0" class="xi-empty">
      <text class="empty-icon">☆</text>
      <text>{{ $t('noMessagesFound') }}</text>
    </view>

    <view v-else>
      <MailListItem
        v-for="item in list"
        :key="item.emailId"
        :item="item"
        type="star"
        :show-star="true"
        @open="openDetail"
        @toggle-star="onCancelStar"
      />
      <view class="list-footer">
        <text v-if="loadingMore">{{ $t('loadingMoreEmails') }}</text>
        <text v-else-if="noMore">{{ $t('noMoreData') }}</text>
        <text v-else class="load-link" @tap="loadMore">{{ $t('loadMoreEmails') }}</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { onShow, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app'
import XiNavBar from '@/components/XiNavBar.vue'
import MailListItem from '@/components/MailListItem.vue'
import { starList, starCancel } from '@/api/email.js'
import { useEmailStore } from '@/stores/email.js'
import { useSettingStore } from '@/stores/setting.js'
import { buildThemeClass } from '@/utils/appearance.js'
import { ensureAppReady } from '@/utils/app-init.js'

const emailStore = useEmailStore()
const settingStore = useSettingStore()
const themeClass = computed(() => buildThemeClass(settingStore.activeColorTheme, settingStore.dark))

const list = ref([])
const firstLoading = ref(true)
const loadingMore = ref(false)
const noMore = ref(false)
const PAGE_SIZE = 30

onShow(async () => {
  const ok = await ensureAppReady({ requireAuth: true })
  if (!ok) return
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
    const data = await emailStore.fetchTwoPhase((full) => starList(0, PAGE_SIZE, full))
    list.value = (data?.list || []).map((i) => ({ ...i, isStar: 1 }))
    noMore.value = list.value.length < PAGE_SIZE
  } finally {
    firstLoading.value = false
  }
}

async function loadMore() {
  if (loadingMore.value || noMore.value || !list.value.length) return
  loadingMore.value = true
  try {
    const lastId = list.value[list.value.length - 1].emailId
    const data = await emailStore.fetchTwoPhase((full) => starList(lastId, PAGE_SIZE, full))
    const items = (data?.list || []).map((i) => ({ ...i, isStar: 1 }))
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
    mailbox: 'starred',
  })
  uni.navigateTo({ url: '/pages/detail/index' })
}

async function onCancelStar(item) {
  await starCancel(item.emailId)
  list.value = list.value.filter((i) => i.emailId !== item.emailId)
  emailStore.notifyStar(item.emailId, 0)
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
  padding: 36rpx 0 100rpx;
  text-align: center;
  font-size: 24rpx;
  color: var(--xi-text-3);
}

.load-link {
  color: var(--xi-primary);
  font-weight: 600;
}
</style>
