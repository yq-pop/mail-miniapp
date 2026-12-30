<template>
  <view v-if="showBanner" class="trans-bar" :class="{ 'is-translated': isTranslatedView }">
    <view class="trans-top">
      <text class="trans-icon">译</text>
      <text v-if="loading" class="trans-msg">{{ $t('mailTranslating', { lang: currentTargetLabel }) }}</text>
      <text v-else-if="errorMsg" class="trans-err">{{ errorMsg }}</text>
      <text v-else-if="isTranslatedView" class="trans-msg">{{ $t('mailTranslatedTo') }} {{ currentTargetLabel }}</text>
      <text v-else class="trans-msg">{{ $t('mailCanTranslateTo', { lang: currentTargetLabel }) }}</text>
    </view>

    <view class="trans-actions">
      <picker :range="languageOptions" range-key="label" :value="targetIndex" :disabled="loading" @change="onPickLang">
        <view class="lang-chip">
          <text>{{ currentTargetLabel }}</text>
          <text class="chip-arrow">▾</text>
        </view>
      </picker>

      <view v-if="!loading && isTranslatedView" class="act-btn outline" @tap="showOriginalContent">
        {{ $t('mailShowOriginal') }}
      </view>
      <view v-else-if="!loading" class="act-btn primary" @tap="runTranslate">
        {{ errorMsg ? $t('mailRetryTranslate') : $t('mailTranslateNow') }}
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { translateEmail } from '@/api/email.js'
import { stripHtmlToText } from '@/utils/email-html.js'
import { useSettingStore } from '@/stores/setting.js'

const CACHE_MAX = 30
const sessionCache = new Map()

const props = defineProps({
  email: { type: Object, required: true },
  manualOpen: { type: Boolean, default: false },
})

const emit = defineEmits(['update:state'])
const { t } = useI18n()
const settingStore = useSettingStore()

const languageOptions = [
  { id: 'zh', label: '简体中文' },
  { id: 'zh-TW', label: '繁體中文' },
  { id: 'en', label: 'English' },
  { id: 'ja', label: '日本語' },
  { id: 'ko', label: '한국어' },
  { id: 'fr', label: 'Français' },
  { id: 'de', label: 'Deutsch' },
  { id: 'es', label: 'Español' },
  { id: 'ru', label: 'Русский' },
  { id: 'pt', label: 'Português' },
]

const defaultTarget = computed(() => (settingStore.lang === 'en' ? 'en' : 'zh'))
const target = ref(defaultTarget.value)
const loading = ref(false)
const errorMsg = ref('')
const ready = ref(false)
const showOriginal = ref(false)
const translatedTarget = ref('')
const translatedSubject = ref('')
const translatedHtml = ref('')
const translatedText = ref('')
let reqSeq = 0

const targetIndex = computed(() => {
  const idx = languageOptions.findIndex((i) => i.id === target.value)
  return idx >= 0 ? idx : 0
})

const currentTargetLabel = computed(() => languageOptions[targetIndex.value]?.label || '简体中文')

const isTranslatedView = computed(
  () => ready.value && !showOriginal.value && translatedTarget.value === target.value
)

const shouldSuggestTranslate = computed(() => {
  const mail = props.email
  if (!mail?.emailId) return false
  const sample = `${mail.subject || ''} ${mail.text || stripHtmlToText(mail.content)}`.slice(0, 2000)
  if (!sample.trim()) return false
  const cleaned = sample.replace(/https?:\/\/\S+/gi, ' ').replace(/\S+@\S+\.\S+/g, ' ')
  const zhCount = (cleaned.match(/[\u4e00-\u9fff]/g) || []).length
  const latinCount = (cleaned.match(/[A-Za-zÀ-ÿ]/g) || []).length
  const otherForeignCount = (cleaned.match(/[\u0400-\u04ff\u3040-\u30ff\uac00-\ud7af]/g) || []).length
  if (defaultTarget.value === 'zh') {
    const foreign = latinCount + otherForeignCount
    return foreign >= 14 && zhCount / (zhCount + foreign) < 0.25
  }
  const nonLatin = zhCount + otherForeignCount
  return nonLatin >= 8 && latinCount / (latinCount + nonLatin) < 0.35
})

const showBanner = computed(() => {
  if (!props.email?.emailId) return false
  if (props.manualOpen) return true
  if (ready.value || loading.value || errorMsg.value) return true
  return shouldSuggestTranslate.value
})

function emitState() {
  emit('update:state', {
    showing: isTranslatedView.value,
    target: isTranslatedView.value ? translatedTarget.value : '',
    targetLabel: isTranslatedView.value ? currentTargetLabel.value : '',
    subject: isTranslatedView.value ? translatedSubject.value : '',
    html: isTranslatedView.value ? translatedHtml.value : '',
    text: isTranslatedView.value ? translatedText.value : '',
  })
}

function reset() {
  reqSeq += 1
  target.value = defaultTarget.value
  loading.value = false
  errorMsg.value = ''
  ready.value = false
  showOriginal.value = false
  translatedTarget.value = ''
  translatedSubject.value = ''
  translatedHtml.value = ''
  translatedText.value = ''
  emitState()
}

watch(() => props.email?.emailId, reset)

function onPickLang(e) {
  const idx = Number(e.detail.value || 0)
  const item = languageOptions[idx]
  if (!item) return
  target.value = item.id
  if (ready.value || isTranslatedView.value) {
    runTranslate()
  }
}

function showOriginalContent() {
  showOriginal.value = true
  emitState()
}

async function runTranslate() {
  const mail = props.email
  if (!mail?.emailId || loading.value) return
  const targetLang = target.value
  const cacheKey = `${mail.emailId}:${targetLang}`
  if (sessionCache.has(cacheKey)) {
    const cached = sessionCache.get(cacheKey)
    translatedTarget.value = targetLang
    translatedSubject.value = cached.subject || ''
    translatedHtml.value = cached.html || ''
    translatedText.value = cached.text || ''
    ready.value = true
    showOriginal.value = false
    errorMsg.value = ''
    emitState()
    return
  }

  const seq = ++reqSeq
  loading.value = true
  errorMsg.value = ''
  try {
    const data = await translateEmail(mail.emailId, targetLang)
    if (seq !== reqSeq) return
    const payload = {
      subject: data?.subject || '',
      html: data?.html || '',
      text: data?.text || '',
    }
    sessionCache.set(cacheKey, payload)
    if (sessionCache.size > CACHE_MAX) {
      const oldest = sessionCache.keys().next().value
      sessionCache.delete(oldest)
    }
    translatedTarget.value = targetLang
    translatedSubject.value = payload.subject
    translatedHtml.value = payload.html
    translatedText.value = payload.text
    ready.value = true
    showOriginal.value = false
    emitState()
  } catch (e) {
    if (seq !== reqSeq) return
    errorMsg.value = e?.message || t('mailTranslationFailed')
  } finally {
    if (seq === reqSeq) loading.value = false
  }
}
</script>

<style lang="scss" scoped>
.trans-bar {
  margin: 16rpx 0 20rpx;
  padding: 18rpx 20rpx;
  border-radius: 16rpx;
  background-color: var(--xi-surface-2);
  border: 1px solid var(--xi-border);
  display: flex;
  flex-direction: column;
  gap: 14rpx;

  &.is-translated {
    background-color: var(--xi-primary-soft);
    border-color: var(--xi-primary-border);
  }
}

.trans-top {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.trans-icon {
  width: 40rpx;
  height: 40rpx;
  border-radius: 10rpx;
  background: var(--xi-gradient);
  color: #ffffff;
  font-size: 22rpx;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.trans-msg {
  font-size: 25rpx;
  color: var(--xi-text);
  font-weight: 500;
}

.trans-err {
  font-size: 24rpx;
  color: var(--xi-danger);
}

.trans-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.lang-chip {
  display: inline-flex;
  align-items: center;
  gap: 6rpx;
  padding: 8rpx 18rpx;
  border-radius: 12rpx;
  background-color: var(--xi-surface);
  border: 1px solid var(--xi-border);
  font-size: 24rpx;
  color: var(--xi-text);
}

.chip-arrow {
  font-size: 20rpx;
  color: var(--xi-text-3);
}

.act-btn {
  padding: 10rpx 22rpx;
  border-radius: 12rpx;
  font-size: 24rpx;
  font-weight: 600;

  &.primary {
    background: var(--xi-gradient);
    color: #ffffff;
  }

  &.outline {
    background-color: var(--xi-surface);
    color: var(--xi-primary);
    border: 1px solid var(--xi-primary-border);
  }
}
</style>
