<template>
  <view :class="['xi-page', themeClass]">
    <XiNavBar :title="$t('inviteCode')" :show-back="true">
      <template #right>
        <text class="nav-act" @tap="openAdd">+ {{ $t('add') }}</text>
        <text class="nav-act danger" @tap="clearUnused">清理无效</text>
      </template>
    </XiNavBar>

    <view class="search-bar">
      <input
        v-model="keyword"
        class="xi-input search-in"
        :placeholder="$t('searchRegKeyDesc')"
        @confirm="loadList"
      />
      <view class="xi-btn xi-btn-primary xi-btn-sm" @tap="loadList">{{ $t('search') }}</view>
    </view>

    <view v-if="!list.length" class="xi-empty">
      <text>{{ $t('noCodeFound') }}</text>
    </view>

    <view v-else class="key-list xi-safe-bottom">
      <view v-for="item in list" :key="item.regKeyId" class="xi-card key-card">
        <view class="key-top">
          <text class="key-code" @tap="copyText(item.code, $t('copySuccessMsg'))">{{ item.code }}</text>
          <text class="xi-tag">{{ item.roleName }}</text>
        </view>
        <view class="key-meta">
          <text>
            {{ $t('remainingUses') }}：{{ item.count > 0 ? item.count : $t('exhausted') }}
          </text>
          <text>
            {{ $t('validUntil') }}：{{ item.expireTime ? formatExpire(item.expireTime) : $t('expired') }}
          </text>
        </view>
        <view class="key-actions">
          <view class="act-btn" @tap="copyText(item.code, $t('copySuccessMsg'))">{{ $t('copy') }}</view>
          <view class="act-btn" @tap="openHistory(item)">{{ $t('history') }}</view>
          <view class="act-btn danger" @tap="removeKey(item)">{{ $t('delete') }}</view>
        </view>
      </view>
    </view>

    <!-- 添加注册密钥弹窗 -->
    <view v-if="showAdd" class="xi-modal-mask" @tap="showAdd = false">
      <view class="xi-modal-card" @tap.stop>
        <view class="xi-modal-header">
          <text>{{ $t('addRegKey') }}</text>
          <text @tap="showAdd = false">✕</text>
        </view>
        <view class="xi-modal-body form-col">
          <view class="code-row">
            <input v-model="addForm.code" class="xi-input code-in" :placeholder="$t('regKey')" />
            <view class="xi-btn xi-btn-sm" @tap="genCode">随机</view>
          </view>
          <picker :range="roleNames" :value="roleIdx" @change="onPickRole">
            <view class="xi-input picker-line">角色：{{ roleNames[roleIdx] || '选择角色' }}</view>
          </picker>
          <picker mode="date" :value="addForm.expireDate" @change="addForm.expireDate = $event.detail.value">
            <view class="xi-input picker-line">有效期至：{{ addForm.expireDate || '选择日期' }}</view>
          </picker>
          <input v-model="addForm.count" class="xi-input" type="number" placeholder="可用次数" />
        </view>
        <view class="xi-modal-footer">
          <view class="xi-btn xi-btn-sm" @tap="showAdd = false">{{ $t('cancel') }}</view>
          <view class="xi-btn xi-btn-primary xi-btn-sm" @tap="submitAdd">{{ $t('add') }}</view>
        </view>
      </view>
    </view>

    <!-- 使用历史弹窗 -->
    <view v-if="showHistory" class="xi-modal-mask" @tap="showHistory = false">
      <view class="xi-modal-card" @tap.stop>
        <view class="xi-modal-header">
          <text>{{ $t('useHistory') }}</text>
          <text @tap="showHistory = false">✕</text>
        </view>
        <scroll-view scroll-y class="xi-modal-body history-scroll">
          <view v-if="!historyList.length" class="xi-empty"><text>暂无使用记录</text></view>
          <view v-for="(h, i) in historyList" :key="i" class="hist-row">
            <text class="hist-email">{{ h.email }}</text>
            <text class="hist-time">{{ formatExpire(h.createTime) }}</text>
          </view>
        </scroll-view>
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
  regKeyList,
  regKeyAdd,
  regKeyDelete,
  regKeyClearNotUse,
  regKeyHistory,
  roleSelectUse,
} from '@/api/admin.js'
import { useSettingStore } from '@/stores/setting.js'
import { tzDayjs } from '@/utils/day.js'
import { buildThemeClass } from '@/utils/appearance.js'
import { copyText, ensureAppReady, showConfirm, showToast } from '@/utils/app-init.js'

const { t } = useI18n()
const settingStore = useSettingStore()
const themeClass = computed(() => buildThemeClass(settingStore.activeColorTheme, settingStore.dark))

const keyword = ref('')
const list = ref([])
const roles = ref([])
const showAdd = ref(false)
const showHistory = ref(false)
const historyList = ref([])

const addForm = reactive({ code: '', roleId: null, expireDate: '', count: '1' })
const roleNames = computed(() => roles.value.map((r) => r.name))
const roleIdx = computed(() => Math.max(0, roles.value.findIndex((r) => r.roleId === addForm.roleId)))

onShow(async () => {
  const ok = await ensureAppReady({ requireAuth: true })
  if (!ok) return
  if (!roles.value.length) {
    roles.value = (await roleSelectUse()) || []
  }
  await loadList()
})

async function loadList() {
  list.value = (await regKeyList({ code: keyword.value.trim() })) || []
}

function formatExpire(dt) {
  return tzDayjs(dt).format('YYYY-MM-DD HH:mm')
}

function genCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let s = ''
  for (let i = 0; i < 12; i++) s += chars[Math.floor(Math.random() * chars.length)]
  addForm.code = s
}

function openAdd() {
  genCode()
  addForm.roleId = roles.value[0]?.roleId || null
  const nextMonth = new Date(Date.now() + 30 * 86400 * 1000)
  addForm.expireDate = nextMonth.toISOString().slice(0, 10)
  addForm.count = '1'
  showAdd.value = true
}

function onPickRole(e) {
  const idx = Number(e.detail.value || 0)
  if (roles.value[idx]) addForm.roleId = roles.value[idx].roleId
}

async function submitAdd() {
  if (!addForm.code.trim()) return showToast(t('emptyRegKeyMsg'))
  if (!addForm.roleId) return showToast('请选择角色')
  if (!addForm.expireDate) return showToast('请选择过期时间')
  await regKeyAdd({
    code: addForm.code.trim(),
    roleId: addForm.roleId,
    count: Math.max(1, Number(addForm.count || 1)),
    expireTime: `${addForm.expireDate} 23:59:59`,
  })
  showAdd.value = false
  showToast(t('addSuccessMsg'), 'success')
  loadList()
}

async function openHistory(item) {
  showHistory.value = true
  historyList.value = (await regKeyHistory(item.regKeyId)) || []
}

async function removeKey(item) {
  const ok = await showConfirm(t('delConfirm', { msg: item.code }))
  if (!ok) return
  await regKeyDelete([item.regKeyId])
  showToast(t('delSuccessMsg'), 'success')
  loadList()
}

async function clearUnused() {
  const ok = await showConfirm('确认清理所有已用完或已过期的注册密钥吗？')
  if (!ok) return
  await regKeyClearNotUse()
  showToast(t('clearSuccess'), 'success')
  loadList()
}
</script>

<style lang="scss" scoped>
.nav-act {
  font-size: 24rpx;
  color: var(--xi-primary);
  font-weight: 600;
  padding: 6rpx 10rpx;

  &.danger {
    color: var(--xi-danger);
  }
}

.search-bar {
  display: flex;
  gap: 12rpx;
  padding: 16rpx 24rpx;
  background-color: var(--xi-surface);
  border-bottom: 1px solid var(--xi-border-light);
}

.search-in {
  flex: 1;
}

.key-list {
  padding: 20rpx 24rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.key-card {
  padding: 22rpx 24rpx;
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.key-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.key-code {
  font-size: 32rpx;
  font-weight: 800;
  letter-spacing: 2rpx;
  color: var(--xi-primary);
}

.key-meta {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
  font-size: 24rpx;
  color: var(--xi-text-2);
}

.key-actions {
  display: flex;
  gap: 10rpx;
}

.act-btn {
  padding: 8rpx 18rpx;
  border-radius: 10rpx;
  background-color: var(--xi-surface-2);
  border: 1px solid var(--xi-border);
  font-size: 22rpx;
  font-weight: 600;

  &.danger {
    color: var(--xi-danger);
    background-color: var(--xi-danger-soft);
  }
}

.form-col {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.code-row {
  display: flex;
  gap: 10rpx;
}

.code-in {
  flex: 1;
}

.picker-line {
  display: flex;
  align-items: center;
}

.history-scroll {
  max-height: 55vh;
}

.hist-row {
  display: flex;
  justify-content: space-between;
  padding: 18rpx 8rpx;
  border-bottom: 1px solid var(--xi-border-light);
  font-size: 24rpx;
}

.hist-time {
  color: var(--xi-text-3);
}
</style>
