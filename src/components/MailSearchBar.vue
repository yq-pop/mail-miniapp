<template>
  <view class="search-bar-wrap">
    <view class="search-row">
      <picker :range="options" range-key="label" :value="selectedIndex" @change="onTypeChange">
        <view class="type-chip">
          <text class="type-text">{{ currentLabel }}</text>
          <text class="type-arrow">▾</text>
        </view>
      </picker>
      <input
        class="search-input"
        :value="modelValue.text"
        :placeholder="placeholder"
        confirm-type="search"
        @input="onTextInput"
        @confirm="emitSearch"
      />
      <text v-if="modelValue.text" class="clear-btn" @tap="clearText">✕</text>
      <view class="filter-toggle" :class="{ active: hasDateFilter || showExtra }" @tap="showExtra = !showExtra">
        <text>筛选</text>
      </view>
      <view class="search-go" @tap="emitSearch">
        <text>{{ $t('search') }}</text>
      </view>
    </view>

    <view v-if="showExtra" class="extra-panel">
      <view v-if="showStatus" class="status-row">
        <text class="extra-label">{{ $t('mailStatus') }}</text>
        <view class="pill-list">
          <view
            v-for="st in statusList"
            :key="st.value"
            class="pill-item"
            :class="{ active: (modelValue.status || 'all') === st.value }"
            @tap="setStatus(st.value)"
          >
            {{ st.label }}
          </view>
        </view>
      </view>

      <view class="date-row">
        <picker mode="date" :value="modelValue.startDate || ''" @change="onStartDate">
          <view class="date-box">{{ modelValue.startDate || $t('searchStartDate') }}</view>
        </picker>
        <text class="date-sep">{{ $t('to') }}</text>
        <picker mode="date" :value="modelValue.endDate || ''" @change="onEndDate">
          <view class="date-box">{{ modelValue.endDate || $t('searchEndDate') }}</view>
        </picker>
        <view v-if="hasAnyFilter" class="reset-btn" @tap="resetAll">{{ $t('reset') }}</view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps({
  modelValue: {
    type: Object,
    required: true,
  },
  options: {
    type: Array,
    default: () => [],
  },
  showStatus: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['update:modelValue', 'search'])
const { t } = useI18n()
const showExtra = ref(false)

const statusList = computed(() => [
  { value: 'all', label: t('all') },
  { value: 'receive', label: t('received') },
  { value: 'send', label: t('sent') },
  { value: 'delete', label: t('selectDeleted') },
  { value: 'noone', label: t('noRecipientTitle') },
])

const selectedIndex = computed(() => {
  const idx = props.options.findIndex((o) => o.type === props.modelValue.type)
  return idx >= 0 ? idx : 0
})

const currentLabel = computed(() => props.options[selectedIndex.value]?.label || t('subject'))
const placeholder = computed(() => t('searchMailBy', { field: currentLabel.value }))

const hasDateFilter = computed(() => Boolean(props.modelValue.startDate || props.modelValue.endDate))
const hasAnyFilter = computed(
  () =>
    Boolean(props.modelValue.text || props.modelValue.startDate || props.modelValue.endDate) ||
    (props.showStatus && props.modelValue.status && props.modelValue.status !== 'all')
)

function patch(partial, trigger = false) {
  const next = { ...props.modelValue, ...partial }
  emit('update:modelValue', next)
  if (trigger) emit('search', next)
}

function onTypeChange(e) {
  const idx = Number(e.detail.value || 0)
  const item = props.options[idx]
  if (item) patch({ type: item.type }, Boolean(props.modelValue.text))
}

function onTextInput(e) {
  patch({ text: e.detail.value || '' }, false)
}

function clearText() {
  patch({ text: '' }, true)
}

function onStartDate(e) {
  patch({ startDate: e.detail.value || '' }, true)
}

function onEndDate(e) {
  patch({ endDate: e.detail.value || '' }, true)
}

function setStatus(val) {
  patch({ status: val }, true)
}

function resetAll() {
  const next = {
    ...props.modelValue,
    text: '',
    startDate: '',
    endDate: '',
    ...(props.showStatus ? { status: 'all' } : {}),
  }
  emit('update:modelValue', next)
  emit('search', next)
}

function emitSearch() {
  emit('search', { ...props.modelValue })
}
</script>

<style lang="scss" scoped>
.search-bar-wrap {
  padding: 16rpx 24rpx;
  background-color: var(--xi-surface);
  border-bottom: 1px solid var(--xi-border-light);
}

.search-row {
  display: flex;
  align-items: center;
  gap: 10rpx;
  background-color: var(--xi-surface-2);
  border: 1px solid var(--xi-border);
  border-radius: 16rpx;
  padding: 6rpx 10rpx;
}

.type-chip {
  display: flex;
  align-items: center;
  gap: 4rpx;
  padding: 10rpx 14rpx;
  background-color: var(--xi-surface);
  border-radius: 12rpx;
  font-size: 23rpx;
  color: var(--xi-text-2);
  white-space: nowrap;
}

.type-arrow {
  font-size: 20rpx;
}

.search-input {
  flex: 1;
  min-width: 0;
  height: 60rpx;
  font-size: 26rpx;
  color: var(--xi-text);
  padding: 0 8rpx;
}

.clear-btn {
  font-size: 26rpx;
  color: var(--xi-text-3);
  padding: 0 8rpx;
}

.filter-toggle {
  padding: 10rpx 14rpx;
  border-radius: 10rpx;
  font-size: 23rpx;
  color: var(--xi-text-2);

  &.active {
    background-color: var(--xi-primary-soft);
    color: var(--xi-primary);
    font-weight: 600;
  }
}

.search-go {
  padding: 10rpx 18rpx;
  border-radius: 12rpx;
  background: var(--xi-gradient);
  color: #ffffff;
  font-size: 23rpx;
  font-weight: 600;
}

.extra-panel {
  margin-top: 14rpx;
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}

.status-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
  flex-wrap: wrap;
}

.extra-label {
  font-size: 23rpx;
  color: var(--xi-text-3);
}

.pill-list {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}

.pill-item {
  padding: 6rpx 18rpx;
  border-radius: 999rpx;
  font-size: 22rpx;
  background-color: var(--xi-surface-2);
  color: var(--xi-text-2);
  border: 1px solid var(--xi-border);

  &.active {
    background-color: var(--xi-primary-soft);
    color: var(--xi-primary);
    border-color: var(--xi-primary-border);
    font-weight: 600;
  }
}

.date-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.date-box {
  padding: 10rpx 18rpx;
  border-radius: 12rpx;
  background-color: var(--xi-surface-2);
  border: 1px solid var(--xi-border);
  font-size: 23rpx;
  color: var(--xi-text-2);
}

.date-sep {
  font-size: 22rpx;
  color: var(--xi-text-3);
}

.reset-btn {
  margin-left: auto;
  font-size: 23rpx;
  color: var(--xi-danger);
  padding: 8rpx 14rpx;
}
</style>
