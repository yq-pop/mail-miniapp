<template>
  <view class="html-render-wrap">
    <!-- 优先使用 mp-html（小程序原生节点树渲染，支持缩放、链接回调、图片预览与安全过滤） -->
    <mp-html
      v-if="cleanedHtml"
      :content="cleanedHtml"
      :selectable="true"
      :preview-img="true"
      :copy-link="true"
      :scroll-table="true"
      :tag-style="tagStyle"
      @linktap="onLinkTap"
    />
    <text v-else class="plain-text" :selectable="true">{{ fallbackText }}</text>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import mpHtml from 'mp-html/dist/uni-app/components/mp-html/mp-html.vue'
import { sanitizeEmailHtml, proxyEmailImages } from '@/utils/email-html.js'
import { copyText } from '@/utils/app-init.js'
import { useSettingStore } from '@/stores/setting.js'

const props = defineProps({
  html: { type: String, default: '' },
  text: { type: String, default: '' },
  emailId: { type: [Number, String], default: '' },
})

const settingStore = useSettingStore()

const cleanedHtml = computed(() => {
  if (!props.html) return ''
  const safe = sanitizeEmailHtml(props.html)
  return proxyEmailImages(safe, props.emailId, settingStore.settings?.r2Domain || '')
})

const fallbackText = computed(() => props.text || '')

const tagStyle = {
  body: 'font-size:14px;line-height:1.65;word-break:break-word;',
  img: 'max-width:100%;height:auto;border-radius:6px;',
  table: 'max-width:100%;border-collapse:collapse;',
  pre: 'overflow-x:auto;padding:10px;border-radius:8px;background:rgba(128,128,128,0.1);font-size:12px;',
  a: 'color:#6366f1;word-break:break-all;',
}

function onLinkTap(e) {
  const href = e?.href
  if (!href) return
  // #ifdef H5
  window.open(href, '_blank', 'noopener,noreferrer')
  // #endif
  // #ifndef H5
  copyText(href, '已复制链接，请在浏览器打开')
  // #endif
}
</script>

<style lang="scss" scoped>
.html-render-wrap {
  width: 100%;
  overflow-x: auto;
  color: var(--xi-text);
  font-size: 28rpx;
  line-height: 1.65;
}

.plain-text {
  display: block;
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 28rpx;
  line-height: 1.65;
  color: var(--xi-text);
}
</style>
