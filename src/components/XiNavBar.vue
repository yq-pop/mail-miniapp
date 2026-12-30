<template>
  <view class="xi-nav-wrap" :style="{ paddingTop: statusBarHeight + 'px' }">
    <view class="xi-nav-inner">
      <view class="xi-nav-left">
        <view v-if="showBack" class="xi-nav-btn" @tap="onBack">
          <text class="xi-nav-arrow">‹</text>
        </view>
        <slot name="left" />
      </view>
      <view class="xi-nav-center">
        <text class="xi-nav-title">{{ title }}</text>
        <text v-if="subtitle" class="xi-nav-sub">{{ subtitle }}</text>
      </view>
      <view class="xi-nav-right">
        <slot name="right" />
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref } from 'vue'

const props = defineProps({
  title: { type: String, default: '' },
  subtitle: { type: String, default: '' },
  showBack: { type: Boolean, default: false },
  fallbackUrl: { type: String, default: '/pages/inbox/index' },
})

const emit = defineEmits(['back'])
const statusBarHeight = ref(0)

try {
  const info = uni.getSystemInfoSync()
  statusBarHeight.value = Number(info?.statusBarHeight || 0)
} catch {
  statusBarHeight.value = 0
}

function onBack() {
  emit('back')
  const pages = getCurrentPages()
  if (pages.length > 1) {
    uni.navigateBack()
  } else {
    uni.switchTab({
      url: props.fallbackUrl,
      fail() {
        uni.reLaunch({ url: props.fallbackUrl })
      },
    })
  }
}
</script>

<style lang="scss" scoped>
.xi-nav-wrap {
  position: sticky;
  top: 0;
  z-index: 60;
  background-color: var(--xi-surface);
  border-bottom: 1px solid var(--xi-border-light);
}

.xi-nav-inner {
  height: 92rpx;
  padding: 0 24rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.xi-nav-left,
.xi-nav-right {
  display: flex;
  align-items: center;
  gap: 12rpx;
  min-width: 88rpx;
}

.xi-nav-right {
  justify-content: flex-end;
}

.xi-nav-center {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.xi-nav-title {
  font-size: 32rpx;
  font-weight: 700;
  color: var(--xi-text);
  max-width: 420rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.xi-nav-sub {
  font-size: 20rpx;
  color: var(--xi-text-3);
  max-width: 420rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.xi-nav-btn {
  width: 64rpx;
  height: 64rpx;
  border-radius: 14rpx;
  background-color: var(--xi-surface-2);
  display: flex;
  align-items: center;
  justify-content: center;
}

.xi-nav-arrow {
  font-size: 44rpx;
  line-height: 1;
  color: var(--xi-text);
  margin-top: -4rpx;
}
</style>
