<template>
  <view :class="['xi-page', themeClass]">
    <XiNavBar :title="$t('drafts')" :show-back="true">
      <template #right>
        <text v-if="draftStore.drafts.length" class="nav-clear" @tap="clearAllDrafts">{{ $t('clear') }}</text>
      </template>
    </XiNavBar>

    <view v-if="!draftStore.drafts.length" class="xi-empty">
      <text class="empty-icon">📝</text>
      <text>{{ $t('noMessagesFound') }}</text>
    </view>

    <view v-else class="draft-list xi-safe-bottom">
      <view
        v-for="item in draftStore.drafts"
        :key="item.draftId"
        class="draft-card xi-card"
        @tap="editDraft(item)"
      >
        <view class="draft-top">
          <text class="draft-to">
            {{ item.receiveEmail?.join(', ') || '(' + $t('noRecipient') + ')' }}
          </text>
          <text class="draft-time">{{ fromNow(item.updateTime || item.createTime, settingStore.lang) }}</text>
        </view>
        <text class="draft-subject">{{ item.subject || '(' + $t('noSubject') + ')' }}</text>
        <text class="draft-snippet">{{ item.text || stripHtmlToText(item.content) }}</text>
        <view class="draft-foot">
          <text v-if="item.attachments?.length" class="xi-tag xi-tag-muted">
            📎 {{ item.attachments.length }}
          </text>
          <text class="del-link" @tap.stop="removeDraft(item)">{{ $t('delete') }}</text>
        </view>
      </view>
    </view>

    <view class="xi-fab" @tap="newCompose">
      <text>✎</text>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import XiNavBar from '@/components/XiNavBar.vue'
import { useDraftStore } from '@/stores/draft.js'
import { useSettingStore } from '@/stores/setting.js'
import { fromNow } from '@/utils/day.js'
import { stripHtmlToText } from '@/utils/email-html.js'
import { buildThemeClass } from '@/utils/appearance.js'
import { showConfirm, showToast } from '@/utils/app-init.js'

const { t } = useI18n()
const draftStore = useDraftStore()
const settingStore = useSettingStore()
const themeClass = computed(() => buildThemeClass(settingStore.activeColorTheme, settingStore.dark))

function editDraft(item) {
  draftStore.setPendingCompose({ mode: 'draft', draft: item })
  uni.navigateTo({ url: '/pages/compose/index' })
}

async function removeDraft(item) {
  const ok = await showConfirm(t('delOneEmailConfirm'))
  if (!ok) return
  draftStore.deleteDrafts([item.draftId])
  showToast(t('delSuccessMsg'), 'success')
}

async function clearAllDrafts() {
  const ok = await showConfirm('确认清空所有本地草稿吗？')
  if (!ok) return
  draftStore.deleteDrafts(draftStore.drafts.map((d) => d.draftId))
  showToast(t('clearSuccess'), 'success')
}

function newCompose() {
  uni.navigateTo({ url: '/pages/compose/index' })
}
</script>

<style lang="scss" scoped>
.nav-clear {
  font-size: 25rpx;
  color: var(--xi-danger);
  font-weight: 600;
}

.empty-icon {
  font-size: 76rpx;
}

.draft-list {
  padding: 20rpx 24rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.draft-card {
  padding: 22rpx 24rpx;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.draft-top {
  display: flex;
  justify-content: space-between;
  gap: 12rpx;
}

.draft-to {
  flex: 1;
  font-size: 26rpx;
  color: var(--xi-text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.draft-time {
  font-size: 22rpx;
  color: var(--xi-text-3);
}

.draft-subject {
  font-size: 29rpx;
  font-weight: 700;
  color: var(--xi-text);
}

.draft-snippet {
  font-size: 24rpx;
  color: var(--xi-text-2);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.draft-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 6rpx;
}

.del-link {
  margin-left: auto;
  font-size: 24rpx;
  color: var(--xi-danger);
}
</style>
