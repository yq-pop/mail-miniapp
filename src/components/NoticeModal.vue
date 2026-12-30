<template>
  <view v-if="visible" class="xi-modal-mask" @tap="$emit('close')">
    <view class="xi-modal-card" @tap.stop>
      <view class="xi-modal-header">
        <text>{{ title || $t('noticeTitle') }}</text>
        <text class="close-x" @tap="$emit('close')">✕</text>
      </view>
      <scroll-view scroll-y class="xi-modal-body notice-body">
        <EmailHtmlView :html="content" :text="content" />
      </scroll-view>
      <view class="xi-modal-footer">
        <view class="xi-btn xi-btn-primary xi-btn-sm" @tap="$emit('close')">{{ $t('confirm') }}</view>
      </view>
    </view>
  </view>
</template>

<script setup>
import EmailHtmlView from './EmailHtmlView.vue'

defineProps({
  visible: { type: Boolean, default: false },
  title: { type: String, default: '' },
  content: { type: String, default: '' },
})

defineEmits(['close'])
</script>

<style lang="scss" scoped>
.close-x {
  font-size: 32rpx;
  color: var(--xi-text-3);
  padding: 0 8rpx;
}

.notice-body {
  max-height: 55vh;
}
</style>
