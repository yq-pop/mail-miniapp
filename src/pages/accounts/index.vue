<template>
  <view :class="['xi-page', themeClass]">
    <XiNavBar :title="$t('emailAccount')" :show-back="true">
      <template #right>
        <text v-if="canAdd" class="nav-act" @tap="openAddModal">+ {{ $t('add') }}</text>
        <text class="nav-act" @tap="refreshList">{{ $t('refresh') }}</text>
      </template>
    </XiNavBar>

    <view class="acc-list xi-safe-bottom">
      <view
        v-for="(item, idx) in accountStore.accounts"
        :key="item.accountId"
        class="acc-card xi-card"
        :class="{ active: item.accountId === accountStore.currentAccountId }"
        @tap="selectAccount(item)"
      >
        <view class="acc-top">
          <view class="acc-main">
            <text class="acc-email">{{ item.email }}</text>
            <text v-if="item.name" class="acc-name">{{ item.name }}</text>
          </view>
          <text v-if="item.accountId === accountStore.currentAccountId" class="xi-tag">当前</text>
        </view>

        <view class="acc-actions" @tap.stop>
          <view
            class="act-pill"
            :class="{ on: item.allReceive === 1 }"
            @tap="toggleAllReceive(item)"
          >
            {{ item.allReceive === 1 ? '📂 全部收取' : '✉ 仅此邮箱' }}
          </view>
          <view class="act-pill" @tap="copyText(item.email, $t('copySuccessMsg'))">
            {{ $t('copy') }}
          </view>
          <view v-if="canSend" class="act-pill" @tap="openRename(item)">
            {{ $t('rename') }}
          </view>
          <view v-if="!isBaseAccount(item)" class="act-pill" @tap="pinAccount(item, idx)">
            {{ $t('pin') }}
          </view>
          <view v-if="!isBaseAccount(item) && canDelete" class="act-pill danger" @tap="removeAccount(item)">
            {{ $t('delete') }}
          </view>
        </view>
      </view>

      <view v-if="!accountStore.noMore && accountStore.accounts.length" class="load-more" @tap="loadMore">
        <text>{{ accountStore.loading ? $t('loadingMoreEmails') : $t('loadMoreEmails') }}</text>
      </view>
    </view>

    <!-- 添加邮箱弹窗 -->
    <view v-if="showAdd" class="xi-modal-mask" @tap="showAdd = false">
      <view class="xi-modal-card" @tap.stop>
        <view class="xi-modal-header">
          <text>{{ $t('addAccount') }}</text>
          <text @tap="showAdd = false">✕</text>
        </view>
        <view class="xi-modal-body modal-form">
          <view class="email-row">
            <input v-model="addForm.prefix" class="prefix-input" :placeholder="$t('emailAccount')" />
            <picker :range="domainList" :value="suffixIdx" @change="onSuffixPick">
              <view class="suffix-box">{{ addForm.suffix }} ▾</view>
            </picker>
          </view>
        </view>
        <view class="xi-modal-footer">
          <view class="xi-btn xi-btn-sm" @tap="showAdd = false">{{ $t('cancel') }}</view>
          <view class="xi-btn xi-btn-primary xi-btn-sm" @tap="submitAdd">{{ $t('add') }}</view>
        </view>
      </view>
    </view>

    <!-- 改名弹窗 -->
    <view v-if="showRename" class="xi-modal-mask" @tap="showRename = false">
      <view class="xi-modal-card" @tap.stop>
        <view class="xi-modal-header">
          <text>{{ $t('changeUserName') }}</text>
          <text @tap="showRename = false">✕</text>
        </view>
        <view class="xi-modal-body">
          <input v-model="renameVal" class="xi-input" :placeholder="$t('username')" />
        </view>
        <view class="xi-modal-footer">
          <view class="xi-btn xi-btn-sm" @tap="showRename = false">{{ $t('cancel') }}</view>
          <view class="xi-btn xi-btn-primary xi-btn-sm" @tap="submitRename">{{ $t('save') }}</view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useI18n } from 'vue-i18n'
import XiNavBar from '@/components/XiNavBar.vue'
import {
  accountAdd,
  accountDelete,
  accountSetAllReceive,
  accountSetAsTop,
  accountSetName,
} from '@/api/account.js'
import { useAccountStore } from '@/stores/account.js'
import { useUserStore } from '@/stores/user.js'
import { useSettingStore } from '@/stores/setting.js'
import { isEmail } from '@/utils/verify.js'
import { buildThemeClass } from '@/utils/appearance.js'
import { copyText, ensureAppReady, showConfirm, showToast } from '@/utils/app-init.js'

const { t } = useI18n()
const accountStore = useAccountStore()
const userStore = useUserStore()
const settingStore = useSettingStore()

const themeClass = computed(() => buildThemeClass(settingStore.activeColorTheme, settingStore.dark))
const domainList = computed(() => settingStore.domainList || [])
const canAdd = computed(() => userStore.hasPerm('account:add') && settingStore.settings.addEmail === 0)
const canDelete = computed(() => userStore.hasPerm('account:delete'))
const canSend = computed(() => userStore.hasPerm('email:send'))

const showAdd = ref(false)
const showRename = ref(false)
const renameVal = ref('')
let editingAccount = null

const addForm = reactive({ prefix: '', suffix: '' })
const suffixIdx = computed(() => Math.max(0, domainList.value.indexOf(addForm.suffix)))

onShow(async () => {
  const ok = await ensureAppReady({ requireAuth: true })
  if (!ok) return
  if (!addForm.suffix && domainList.value.length) addForm.suffix = domainList.value[0]
  if (userStore.hasPerm('account:query') && accountStore.accounts.length === 0) {
    await accountStore.loadAccounts(true)
  }
})

function isBaseAccount(item) {
  return item.accountId === userStore.user?.account?.accountId
}

function selectAccount(item) {
  accountStore.setCurrentAccount(item)
  showToast(`已切换至 ${item.email}`)
  uni.navigateBack()
}

async function refreshList() {
  await accountStore.loadAccounts(true)
}

async function loadMore() {
  await accountStore.loadAccounts(false)
}

async function toggleAllReceive(item) {
  const prev = item.allReceive
  accountStore.accounts.forEach((a) => {
    if (a.accountId !== item.accountId) a.allReceive = 0
  })
  item.allReceive = prev ? 0 : 1
  try {
    await accountSetAllReceive(item.accountId)
    accountStore.setCurrentAccount(item)
    showToast(item.allReceive ? '已开启全部收取' : '已切换为单邮箱收取', 'success')
  } catch {
    item.allReceive = prev
  }
}

function openAddModal() {
  addForm.prefix = ''
  addForm.suffix = addForm.suffix || domainList.value[0] || ''
  showAdd.value = true
}

function onSuffixPick(e) {
  const idx = Number(e.detail.value || 0)
  if (domainList.value[idx]) addForm.suffix = domainList.value[idx]
}

async function submitAdd() {
  const prefix = addForm.prefix.trim()
  if (!prefix) return showToast(t('emptyEmailMsg'))
  if (prefix.length < (settingStore.settings.minEmailPrefix || 0)) {
    return showToast(t('minEmailPrefix', { msg: settingStore.settings.minEmailPrefix }))
  }
  const email = prefix + addForm.suffix
  if (!isEmail(email)) return showToast(t('notEmailMsg'))

  const created = await accountAdd(email, '')
  if (created) {
    accountStore.accounts.splice(1, 0, created)
  } else {
    await accountStore.loadAccounts(true)
  }
  showAdd.value = false
  showToast(t('addSuccessMsg'), 'success')
}

function openRename(item) {
  editingAccount = item
  renameVal.value = item.name || ''
  showRename.value = true
}

async function submitRename() {
  if (!editingAccount) return
  const name = renameVal.value.trim()
  if (!name) return showToast(t('emptyUserNameMsg'))
  await accountSetName(editingAccount.accountId, name)
  editingAccount.name = name
  if (isBaseAccount(editingAccount)) {
    userStore.user.name = name
  }
  showRename.value = false
  showToast(t('saveSuccessMsg'), 'success')
}

async function pinAccount(item, idx) {
  await accountSetAsTop(item.accountId)
  const [moved] = accountStore.accounts.splice(idx, 1)
  accountStore.accounts.splice(1, 0, moved)
  showToast(t('setSuccess'), 'success')
}

async function removeAccount(item) {
  const ok = await showConfirm(t('delConfirm', { msg: item.email }))
  if (!ok) return
  await accountDelete(item.accountId)
  accountStore.accounts = accountStore.accounts.filter((a) => a.accountId !== item.accountId)
  if (accountStore.currentAccountId === item.accountId && accountStore.accounts[0]) {
    accountStore.setCurrentAccount(accountStore.accounts[0])
  }
  showToast(t('delSuccessMsg'), 'success')
}
</script>

<style lang="scss" scoped>
.nav-act {
  font-size: 25rpx;
  color: var(--xi-primary);
  font-weight: 600;
  padding: 6rpx 10rpx;
}

.acc-list {
  padding: 20rpx 24rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.acc-card {
  padding: 24rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;

  &.active {
    border-color: var(--xi-primary);
    background-color: var(--xi-primary-soft);
  }
}

.acc-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.acc-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}

.acc-email {
  font-size: 29rpx;
  font-weight: 700;
  color: var(--xi-text);
  word-break: break-all;
}

.acc-name {
  font-size: 23rpx;
  color: var(--xi-text-2);
}

.acc-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}

.act-pill {
  padding: 8rpx 18rpx;
  border-radius: 12rpx;
  background-color: var(--xi-surface-2);
  border: 1px solid var(--xi-border);
  font-size: 22rpx;
  color: var(--xi-text-2);
  font-weight: 600;

  &.on {
    background-color: var(--xi-primary-soft);
    color: var(--xi-primary);
    border-color: var(--xi-primary-border);
  }

  &.danger {
    background-color: var(--xi-danger-soft);
    color: var(--xi-danger);
    border-color: rgba(239, 68, 68, 0.25);
  }
}

.load-more {
  text-align: center;
  padding: 24rpx 0;
  color: var(--xi-primary);
  font-size: 25rpx;
}

.email-row {
  display: flex;
  align-items: center;
  border: 1px solid var(--xi-border);
  border-radius: 14rpx;
  background-color: var(--xi-surface-2);
  overflow: hidden;
}

.prefix-input {
  flex: 1;
  height: 80rpx;
  padding: 0 20rpx;
  font-size: 27rpx;
  color: var(--xi-text);
}

.suffix-box {
  height: 80rpx;
  line-height: 80rpx;
  padding: 0 20rpx;
  background-color: var(--xi-surface);
  border-left: 1px solid var(--xi-border);
  font-size: 25rpx;
  font-weight: 600;
  color: var(--xi-text-2);
}
</style>
