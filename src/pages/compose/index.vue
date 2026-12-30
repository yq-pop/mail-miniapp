<template>
  <view :class="['xi-page', themeClass]">
    <XiNavBar :title="pageTitle" :show-back="true" @back="onNavBack">
      <template #right>
        <view class="nav-link" @tap="saveAsDraft">{{ $t('save') }}</view>
      </template>
    </XiNavBar>

    <view class="compose-body xi-safe-bottom">
      <!-- 发件账号与发送模式 -->
      <view class="xi-card form-card">
        <view class="row-line">
          <text class="row-label">{{ $t('from') }}</text>
          <text class="row-static">{{ form.sendEmail }}</text>
        </view>

        <!-- 收件人 -->
        <view class="row-block">
          <view class="row-head">
            <text class="row-label">{{ $t('recipient') }}</text>
            <view class="row-tools">
              <text class="tool-link" @tap="openContacts('receiveEmail')">{{ $t('recentContacts') }}</text>
              <text v-if="!showCc && form.manyType === 'together'" class="tool-link" @tap="showCc = true">
                +{{ $t('cc') }}
              </text>
              <text v-if="!showBcc && form.manyType === 'together'" class="tool-link" @tap="showBcc = true">
                +{{ $t('bcc') }}
              </text>
            </view>
          </view>
          <view v-if="form.receiveEmail.length" class="tag-list">
            <view v-for="(addr, idx) in form.receiveEmail" :key="addr" class="addr-tag">
              <text>{{ addr }}</text>
              <text class="tag-del" @tap="form.receiveEmail.splice(idx, 1)">✕</text>
            </view>
          </view>
          <view class="add-row">
            <input
              v-model="inputs.receive"
              class="addr-input"
              placeholder="输入邮箱，逗号或回车添加"
              confirm-type="done"
              @confirm="commitAddr('receive')"
              @blur="commitAddr('receive')"
            />
            <view class="xi-btn xi-btn-sm" @tap="commitAddr('receive')">{{ $t('add') }}</view>
          </view>
        </view>

        <!-- 抄送 -->
        <view v-if="showCc && form.manyType === 'together'" class="row-block">
          <view class="row-head">
            <text class="row-label">{{ $t('cc') }}</text>
            <text class="tool-link" @tap="openContacts('ccEmail')">{{ $t('recentContacts') }}</text>
          </view>
          <view v-if="form.ccEmail.length" class="tag-list">
            <view v-for="(addr, idx) in form.ccEmail" :key="addr" class="addr-tag">
              <text>{{ addr }}</text>
              <text class="tag-del" @tap="form.ccEmail.splice(idx, 1)">✕</text>
            </view>
          </view>
          <view class="add-row">
            <input
              v-model="inputs.cc"
              class="addr-input"
              placeholder="抄送邮箱"
              confirm-type="done"
              @confirm="commitAddr('cc')"
              @blur="commitAddr('cc')"
            />
            <view class="xi-btn xi-btn-sm" @tap="commitAddr('cc')">{{ $t('add') }}</view>
          </view>
        </view>

        <!-- 密送 -->
        <view v-if="showBcc && form.manyType === 'together'" class="row-block">
          <view class="row-head">
            <text class="row-label">{{ $t('bcc') }}</text>
            <text class="tool-link" @tap="openContacts('bccEmail')">{{ $t('recentContacts') }}</text>
          </view>
          <view v-if="form.bccEmail.length" class="tag-list">
            <view v-for="(addr, idx) in form.bccEmail" :key="addr" class="addr-tag">
              <text>{{ addr }}</text>
              <text class="tag-del" @tap="form.bccEmail.splice(idx, 1)">✕</text>
            </view>
          </view>
          <view class="add-row">
            <input
              v-model="inputs.bcc"
              class="addr-input"
              placeholder="密送邮箱"
              confirm-type="done"
              @confirm="commitAddr('bcc')"
              @blur="commitAddr('bcc')"
            />
            <view class="xi-btn xi-btn-sm" @tap="commitAddr('bcc')">{{ $t('add') }}</view>
          </view>
        </view>

        <!-- 主题 -->
        <view class="row-block">
          <text class="row-label">{{ $t('subject') }}</text>
          <input v-model="form.subject" class="xi-input" :placeholder="$t('subjectInputDesc')" />
        </view>

        <!-- 发送模式：合并发送 / 分别发送 -->
        <view class="row-line">
          <text class="row-label">发送方式</text>
          <view class="mode-switch">
            <view
              class="mode-chip"
              :class="{ active: form.manyType === 'together' }"
              @tap="setManyType('together')"
            >
              {{ togetherLabel }}
            </view>
            <view
              class="mode-chip"
              :class="{ active: form.manyType === 'divide' }"
              @tap="setManyType('divide')"
            >
              {{ separateLabel }}
            </view>
          </view>
        </view>
      </view>

      <!-- 正文富文本编辑器（小程序原生 <editor> + 格式工具栏） -->
      <view class="xi-card editor-card">
        <view class="editor-toolbar">
          <view class="tb-btn" @tap="formatEditor('bold')"><text>B</text></view>
          <view class="tb-btn" @tap="formatEditor('italic')"><text>I</text></view>
          <view class="tb-btn" @tap="formatEditor('underline')"><text>U</text></view>
          <view class="tb-btn" @tap="formatEditor('list', 'bullet')"><text>• 列表</text></view>
          <view class="tb-btn" @tap="insertDivider"><text>—</text></view>
          <view class="tb-btn" @tap="toggleRawMode"><text>{{ rawMode ? '富文本' : '纯文本' }}</text></view>
        </view>

        <textarea
          v-if="rawMode"
          v-model="plainContent"
          class="plain-editor"
          :maxlength="-1"
          placeholder="请输入邮件正文..."
          @input="onPlainInput"
        />

        <editor
          v-else
          id="mailEditor"
          class="rich-editor"
          placeholder="请输入邮件正文..."
          :show-img-size="true"
          :show-img-toolbar="true"
          :show-img-resize="true"
          @ready="onEditorReady"
          @input="onEditorInput"
        />
      </view>

      <!-- 附件区域 -->
      <view class="xi-card att-card">
        <view class="att-head">
          <text class="row-label">{{ $t('attachments') }} ({{ form.attachments.length }})</text>
          <view class="att-add-btns">
            <view class="xi-btn xi-btn-sm" @tap="chooseImageAtt">+ 图片</view>
            <view class="xi-btn xi-btn-sm" @tap="chooseFileAtt">+ 文件</view>
          </view>
        </view>

        <view v-if="form.attachments.length" class="att-list">
          <view v-for="(att, idx) in form.attachments" :key="att.filename + idx" class="att-row">
            <view class="att-meta">
              <text class="att-name">{{ att.filename }}</text>
              <text class="att-size">{{ formatBytes(att.size) }}</text>
            </view>
            <text class="att-del" @tap="form.attachments.splice(idx, 1)">删除</text>
          </view>
        </view>
      </view>

      <!-- 底部操作栏 -->
      <view class="footer-actions">
        <view class="xi-btn" @tap="clearAll">{{ $t('clear') }}</view>
        <view class="xi-btn" @tap="saveAsDraft">存草稿</view>
        <button class="xi-btn xi-btn-primary send-btn" :loading="sending" :disabled="sending" @tap="submitSend">
          {{ form.manyType === 'divide' ? separateLabel : togetherLabel }}
        </button>
      </view>
    </view>

    <!-- 最近联系人选择器 -->
    <view v-if="showContacts" class="xi-modal-mask" @tap="showContacts = false">
      <view class="xi-modal-card" @tap.stop>
        <view class="xi-modal-header">
          <text>{{ $t('recentContacts') }}</text>
          <text @tap="showContacts = false">✕</text>
        </view>
        <scroll-view scroll-y class="xi-modal-body contacts-list">
          <view v-if="!draftStore.recentContacts.length" class="xi-empty">
            <text>暂无最近联系人</text>
          </view>
          <view
            v-for="addr in draftStore.recentContacts"
            :key="addr"
            class="contact-item"
            :class="{ active: pickedContacts.includes(addr) }"
            @tap="toggleContact(addr)"
          >
            <text class="contact-email">{{ addr }}</text>
            <text v-if="pickedContacts.includes(addr)" class="contact-check">✓</text>
          </view>
        </scroll-view>
        <view class="xi-modal-footer">
          <view class="xi-btn xi-btn-danger xi-btn-sm" @tap="clearSelectedContacts">{{ $t('clear') }}</view>
          <view class="xi-btn xi-btn-primary xi-btn-sm" @tap="confirmContacts">{{ $t('selectContacts') }}</view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, getCurrentInstance, reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { useI18n } from 'vue-i18n'
import XiNavBar from '@/components/XiNavBar.vue'
import { emailSend } from '@/api/email.js'
import { useAccountStore } from '@/stores/account.js'
import { useUserStore } from '@/stores/user.js'
import { useSettingStore } from '@/stores/setting.js'
import { useDraftStore } from '@/stores/draft.js'
import { useEmailStore } from '@/stores/email.js'
import { isEmail, formatBytes } from '@/utils/verify.js'
import { buildThemeClass } from '@/utils/appearance.js'
import { formatDetailDate } from '@/utils/day.js'
import { stripHtmlToText } from '@/utils/email-html.js'
import { ensureAppReady, showConfirm, showToast } from '@/utils/app-init.js'

const { t } = useI18n()
const instance = getCurrentInstance()
const accountStore = useAccountStore()
const userStore = useUserStore()
const settingStore = useSettingStore()
const draftStore = useDraftStore()
const emailStore = useEmailStore()

const themeClass = computed(() => buildThemeClass(settingStore.activeColorTheme, settingStore.dark))
const showCc = ref(false)
const showBcc = ref(false)
const sending = ref(false)
const rawMode = ref(false)
const plainContent = ref('')
const showContacts = ref(false)
const contactField = ref('receiveEmail')
const pickedContacts = ref([])
let editorCtx = null
let initialHtml = ''

const inputs = reactive({ receive: '', cc: '', bcc: '' })

const form = reactive({
  sendEmail: '',
  accountId: -1,
  name: '',
  receiveEmail: [],
  ccEmail: [],
  bccEmail: [],
  subject: '',
  content: '',
  text: '',
  sendType: '',
  manyType: 'together',
  emailId: 0,
  attachments: [],
  draftId: null,
})

const pageTitle = computed(() => {
  if (form.sendType === 'reply') return t('reply')
  if (form.sendType === 'forward') return t('forward')
  return t('compose')
})

const togetherLabel = computed(() => {
  if (form.sendType === 'reply') return t('reply')
  if (form.sendType === 'forward') return t('forward')
  return t('send')
})

const separateLabel = computed(() => {
  if (form.sendType === 'reply') return t('separateReply')
  if (form.sendType === 'forward') return t('separateForward')
  return t('separateSend')
})

onLoad(async () => {
  const ok = await ensureAppReady({ requireAuth: true })
  if (!ok) return
  const curAccount = accountStore.currentAccount?.accountId
    ? accountStore.currentAccount
    : userStore.user?.account || {}
  form.accountId = curAccount.accountId || -1
  form.sendEmail = curAccount.email || userStore.user?.email || ''
  form.name = curAccount.name || userStore.user?.name || ''

  const pending = draftStore.consumePendingCompose()
  if (pending) {
    applyPending(pending)
  }
})

function applyPending(pending) {
  if (pending.mode === 'reply' && pending.email) {
    const mail = pending.email
    form.sendType = 'reply'
    form.emailId = mail.emailId || 0
    if (mail.sendEmail) form.receiveEmail = [mail.sendEmail]
    form.subject = mail.subject?.startsWith('Re:') ? mail.subject : `Re: ${mail.subject || ''}`
    const quote = `<p><br/></p><blockquote style="border-left:3px solid #cbd5e1;padding-left:10px;color:#64748b;"><div>${formatDetailDate(
      mail.createTime
    )} ${mail.name || ''} &lt;${mail.sendEmail || ''}&gt; ${t('wrote')}:</div>${
      mail.content || `<pre>${mail.text || ''}</pre>`
    }</blockquote>`
    initialHtml = quote
    form.content = quote
    form.text = stripHtmlToText(quote)
    plainContent.value = form.text
  } else if (pending.mode === 'forward' && pending.email) {
    const mail = pending.email
    form.sendType = 'forward'
    form.subject = mail.subject?.startsWith('Fwd:') ? mail.subject : `Fwd: ${mail.subject || ''}`
    const fwd = mail.content || `<pre>${mail.text || ''}</pre>`
    initialHtml = fwd
    form.content = fwd
    form.text = stripHtmlToText(fwd)
    plainContent.value = form.text
  } else if (pending.mode === 'draft' && pending.draft) {
    const d = pending.draft
    form.draftId = d.draftId
    form.receiveEmail = [...(d.receiveEmail || [])]
    form.ccEmail = [...(d.ccEmail || [])]
    form.bccEmail = [...(d.bccEmail || [])]
    showCc.value = form.ccEmail.length > 0
    showBcc.value = form.bccEmail.length > 0
    form.subject = d.subject || ''
    form.content = d.content || ''
    form.text = d.text || ''
    form.attachments = [...(d.attachments || [])]
    initialHtml = form.content
    plainContent.value = form.text || stripHtmlToText(form.content)
  }
}

function onEditorReady() {
  uni
    .createSelectorQuery()
    .in(instance?.proxy)
    .select('#mailEditor')
    .context((res) => {
      editorCtx = res?.context || null
      if (editorCtx && initialHtml) {
        editorCtx.setContents({ html: initialHtml })
      }
    })
    .exec()
}

function onEditorInput(e) {
  form.content = e.detail?.html || ''
  form.text = e.detail?.text || ''
}

function onPlainInput() {
  form.text = plainContent.value
  form.content = `<div style="white-space:pre-wrap;word-break:break-word;">${plainContent.value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')}</div>`
}

function toggleRawMode() {
  rawMode.value = !rawMode.value
  if (rawMode.value) {
    plainContent.value = form.text || stripHtmlToText(form.content)
  } else {
    initialHtml = form.content
  }
}

function formatEditor(name, value) {
  if (!editorCtx) return
  editorCtx.format(name, value)
}

function insertDivider() {
  if (!editorCtx) return
  editorCtx.insertDivider()
}

function setManyType(mode) {
  form.manyType = mode
  if (mode === 'divide') {
    form.ccEmail = []
    form.bccEmail = []
    showCc.value = false
    showBcc.value = false
  }
}

function commitAddr(key) {
  const raw = inputs[key].trim()
  if (!raw) return
  const targetMap = { receive: 'receiveEmail', cc: 'ccEmail', bcc: 'bccEmail' }
  const field = targetMap[key]
  const items = raw
    .split(/[,，;\s]+/)
    .map((s) => s.trim())
    .filter(Boolean)
  let invalid = false
  items.forEach((email) => {
    if (isEmail(email)) {
      if (!form[field].includes(email)) form[field].push(email)
    } else {
      invalid = true
    }
  })
  if (invalid) showToast(t('notEmailMsg'))
  inputs[key] = ''
}

function openContacts(field) {
  contactField.value = field
  pickedContacts.value = [...form[field]]
  showContacts.value = true
}

function toggleContact(addr) {
  const idx = pickedContacts.value.indexOf(addr)
  if (idx >= 0) pickedContacts.value.splice(idx, 1)
  else pickedContacts.value.push(addr)
}

function confirmContacts() {
  const field = contactField.value
  pickedContacts.value.forEach((addr) => {
    if (!form[field].includes(addr)) form[field].push(addr)
  })
  showContacts.value = false
}

async function clearSelectedContacts() {
  if (!pickedContacts.value.length) return
  const ok = await showConfirm(t('confirmDeletionOfContacts'))
  if (!ok) return
  draftStore.removeRecentContacts(pickedContacts.value)
  pickedContacts.value = []
}

function readLocalFileBase64(filePath) {
  return new Promise((resolve, reject) => {
    // #ifdef MP-WEIXIN
    const fs = wx.getFileSystemManager()
    fs.readFile({
      filePath,
      encoding: 'base64',
      success: (res) => resolve(res.data),
      fail: reject,
    })
    // #endif
    // #ifdef H5
    fetch(filePath)
      .then((r) => r.blob())
      .then((blob) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '')
        reader.onerror = reject
        reader.readAsDataURL(blob)
      })
      .catch(reject)
    // #endif
  })
}

function chooseImageAtt() {
  uni.chooseImage({
    count: 5,
    success: async (res) => {
      const files = res.tempFiles || []
      for (const file of files) {
        try {
          const path = file.path || file.tempFilePath
          const base64 = await readLocalFileBase64(path)
          const filename = file.name || `image_${Date.now()}.jpg`
          form.attachments.push({
            filename,
            size: file.size || Math.round((base64.length * 3) / 4),
            contentType: file.type || 'image/jpeg',
            content: base64,
          })
        } catch (e) {
          console.error('[compose] read image failed', e)
        }
      }
    },
  })
}

function chooseFileAtt() {
  // #ifdef MP-WEIXIN
  wx.chooseMessageFile({
    count: 5,
    type: 'file',
    success: async (res) => {
      for (const file of res.tempFiles || []) {
        try {
          const base64 = await readLocalFileBase64(file.path)
          form.attachments.push({
            filename: file.name,
            size: file.size || 0,
            contentType: 'application/octet-stream',
            content: base64,
          })
        } catch (e) {
          console.error('[compose] read file failed', e)
        }
      }
    },
  })
  // #endif
  // #ifdef H5
  const input = document.createElement('input')
  input.type = 'file'
  input.multiple = true
  input.onchange = async (e) => {
    const fileList = e.target.files || []
    for (const file of fileList) {
      const reader = new FileReader()
      const base64 = await new Promise((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '')
        reader.onerror = reject
        reader.readAsDataURL(file)
      })
      form.attachments.push({
        filename: file.name,
        size: file.size,
        contentType: file.type || 'application/octet-stream',
        content: base64,
      })
    }
  }
  input.click()
  // #endif
}

function saveAsDraft() {
  commitAddr('receive')
  commitAddr('cc')
  commitAddr('bcc')
  if (!form.subject && !form.content && !form.receiveEmail.length) {
    showToast('当前内容为空')
    return
  }
  const saved = draftStore.saveDraft({
    draftId: form.draftId,
    receiveEmail: [...form.receiveEmail],
    ccEmail: [...form.ccEmail],
    bccEmail: [...form.bccEmail],
    subject: form.subject,
    content: form.content,
    text: form.text,
    attachments: [...form.attachments],
  })
  form.draftId = saved.draftId
  showToast('已保存至草稿箱', 'success')
}

async function clearAll() {
  const ok = await showConfirm(t('clearContentConfirm'))
  if (!ok) return
  form.receiveEmail = []
  form.ccEmail = []
  form.bccEmail = []
  form.subject = ''
  form.content = ''
  form.text = ''
  form.attachments = []
  plainContent.value = ''
  if (editorCtx) editorCtx.clear()
}

function onNavBack() {
  if (form.subject || form.text || form.receiveEmail.length) {
    saveAsDraft()
  }
}

async function submitSend() {
  commitAddr('receive')
  commitAddr('cc')
  commitAddr('bcc')
  if (sending.value) return showToast(t('sendingErrorMsg'))
  if (!form.receiveEmail.length) return showToast(t('emptyRecipientMsg'))
  if (!form.subject.trim()) return showToast(t('emptySubjectMsg'))
  if (!form.content && !form.text) return showToast(t('emptyContentMsg'))

  sending.value = true
  uni.showLoading({ title: t('sending') })
  try {
    const result = await emailSend({
      accountId: form.accountId,
      name: form.name,
      sendEmail: form.sendEmail,
      receiveEmail: form.receiveEmail,
      ccEmail: form.ccEmail,
      bccEmail: form.bccEmail,
      subject: form.subject,
      content: form.content || `<pre>${form.text}</pre>`,
      text: form.text || stripHtmlToText(form.content),
      manyType: form.manyType,
      sendType: form.sendType,
      emailId: form.emailId,
      attachments: form.attachments,
    })

    draftStore.addRecentContacts([...form.receiveEmail, ...form.ccEmail, ...form.bccEmail])
    userStore.fetchUserInfo().catch(() => {})
    emailStore.lastSentTs = Date.now()

    if (result?.failedRecipients?.length) {
      form.receiveEmail = result.failedRecipients
      const sentCount = Array.isArray(result.emails) ? result.emails.length : 0
      showToast(t('partialSendMsg', { count: sentCount, failed: result.failedRecipients.length }))
      return
    }

    if (form.draftId) {
      draftStore.deleteDrafts([form.draftId])
    }
    showToast(t('sendSuccessMsg'), 'success')
    setTimeout(() => {
      uni.navigateBack({
        fail() {
          uni.switchTab({ url: '/pages/sent/index' })
        },
      })
    }, 500)
  } catch (err) {
    showToast(err?.message || t('sendFailMsg'))
  } finally {
    sending.value = false
    uni.hideLoading()
  }
}
</script>

<style lang="scss" scoped>
.nav-link {
  font-size: 26rpx;
  color: var(--xi-primary);
  font-weight: 600;
  padding: 8rpx 12rpx;
}

.compose-body {
  padding: 20rpx 24rpx;
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.form-card {
  padding: 24rpx;
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.row-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.row-block {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.row-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.row-label {
  font-size: 25rpx;
  font-weight: 700;
  color: var(--xi-text-2);
}

.row-static {
  font-size: 26rpx;
  color: var(--xi-text);
  font-weight: 600;
}

.row-tools {
  display: flex;
  gap: 16rpx;
}

.tool-link {
  font-size: 23rpx;
  color: var(--xi-primary);
  font-weight: 600;
}

.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}

.addr-tag {
  display: inline-flex;
  align-items: center;
  gap: 8rpx;
  padding: 6rpx 16rpx;
  border-radius: 999rpx;
  background-color: var(--xi-primary-soft);
  color: var(--xi-primary);
  font-size: 23rpx;
}

.tag-del {
  font-size: 20rpx;
  opacity: 0.75;
}

.add-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.addr-input {
  flex: 1;
  height: 70rpx;
  padding: 0 18rpx;
  border-radius: 14rpx;
  background-color: var(--xi-surface-2);
  border: 1px solid var(--xi-border);
  font-size: 26rpx;
  color: var(--xi-text);
}

.mode-switch {
  display: flex;
  gap: 10rpx;
}

.mode-chip {
  padding: 8rpx 20rpx;
  border-radius: 12rpx;
  font-size: 23rpx;
  background-color: var(--xi-surface-2);
  color: var(--xi-text-2);
  border: 1px solid var(--xi-border);

  &.active {
    background-color: var(--xi-primary-soft);
    color: var(--xi-primary);
    border-color: var(--xi-primary-border);
    font-weight: 700;
  }
}

.editor-card {
  overflow: hidden;
}

.editor-toolbar {
  display: flex;
  align-items: center;
  gap: 10rpx;
  padding: 14rpx 18rpx;
  border-bottom: 1px solid var(--xi-border-light);
  background-color: var(--xi-surface-2);
  flex-wrap: wrap;
}

.tb-btn {
  padding: 8rpx 18rpx;
  border-radius: 10rpx;
  background-color: var(--xi-surface);
  border: 1px solid var(--xi-border);
  font-size: 24rpx;
  font-weight: 700;
  color: var(--xi-text);
}

.rich-editor,
.plain-editor {
  width: 100%;
  min-height: 360rpx;
  padding: 20rpx 24rpx;
  font-size: 28rpx;
  line-height: 1.65;
  color: var(--xi-text);
}

.att-card {
  padding: 22rpx 24rpx;
}

.att-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.att-add-btns {
  display: flex;
  gap: 10rpx;
}

.att-list {
  margin-top: 16rpx;
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.att-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14rpx 16rpx;
  border-radius: 12rpx;
  background-color: var(--xi-surface-2);
}

.att-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.att-name {
  font-size: 25rpx;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.att-size {
  font-size: 21rpx;
  color: var(--xi-text-3);
}

.att-del {
  font-size: 24rpx;
  color: var(--xi-danger);
  padding-left: 16rpx;
}

.footer-actions {
  display: flex;
  gap: 14rpx;
}

.send-btn {
  flex: 1;
}

.contacts-list {
  max-height: 55vh;
}

.contact-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20rpx 16rpx;
  border-bottom: 1px solid var(--xi-border-light);

  &.active {
    background-color: var(--xi-primary-soft);
    border-radius: 12rpx;
  }
}

.contact-email {
  font-size: 26rpx;
  color: var(--xi-text);
}

.contact-check {
  color: var(--xi-primary);
  font-weight: 700;
}
</style>
