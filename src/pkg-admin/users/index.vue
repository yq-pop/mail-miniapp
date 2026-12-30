<template>
  <view :class="['xi-page', themeClass]">
    <XiNavBar :title="$t('allUsers')" :show-back="true">
      <template #right>
        <text class="nav-act" @tap="openAddUser">+ {{ $t('addUser') }}</text>
      </template>
    </XiNavBar>

    <!-- 筛选栏 -->
    <view class="filter-bar">
      <view class="search-line">
        <input
          v-model="query.email"
          class="xi-input search-input"
          :placeholder="$t('searchByEmail')"
          confirm-type="search"
          @confirm="searchUsers"
        />
        <view class="xi-btn xi-btn-primary xi-btn-sm" @tap="searchUsers">{{ $t('search') }}</view>
      </view>

      <scroll-view scroll-x class="pills-scroll">
        <view class="pills-row">
          <view
            v-for="opt in statusOptions"
            :key="opt.value"
            class="pill"
            :class="{ active: query.status === opt.value }"
            @tap="setStatus(opt.value)"
          >
            {{ opt.label }}
          </view>
          <view
            class="pill"
            :class="{ active: query.timeSort === 0 }"
            @tap="setSort(query.timeSort === 0 ? 1 : 0)"
          >
            {{ query.timeSort === 0 ? '注册最新 ↓' : '注册最早 ↑' }}
          </view>
        </view>
      </scroll-view>
      <text class="count-tip">{{ $t('userCount', { total }) }}</text>
    </view>

    <view v-if="loading && !users.length" class="loading-box">
      <text>{{ $t('loadingMailContent') }}</text>
    </view>

    <view v-else-if="!users.length" class="xi-empty">
      <text>{{ $t('noMessagesFound') }}</text>
    </view>

    <view v-else class="user-list xi-safe-bottom">
      <view v-for="u in users" :key="u.userId" class="xi-card user-card">
        <view class="user-head">
          <view class="user-main">
            <text class="user-email" @tap="copyText(u.email, $t('copySuccessMsg'))">{{ u.email }}</text>
            <view class="tag-row">
              <text class="xi-tag">{{ u.name || 'Role' }}</text>
              <text v-if="u.isDel === 1" class="xi-tag xi-tag-danger">{{ $t('deleted') }}</text>
              <text v-else-if="u.status === 1" class="xi-tag xi-tag-warning">{{ $t('banned') }}</text>
              <text v-else class="xi-tag xi-tag-success">{{ $t('normal') }}</text>
            </view>
          </view>
          <text class="user-date">{{ fromNow(u.createTime, settingStore.lang) }}</text>
        </view>

        <view class="user-stats">
          <text>发信: {{ u.sendCount || 0 }}</text>
          <text>邮箱数: {{ u.accountCount || 0 }}</text>
          <text v-if="u.activeIp">IP: {{ u.activeIp }}</text>
        </view>

        <view class="user-actions">
          <view class="act-btn" @tap="openUserAccounts(u)">名下邮箱</view>
          <view class="act-btn" @tap="openRoleModal(u)">改角色</view>
          <view class="act-btn" @tap="openPwdModal(u)">改密码</view>
          <view class="act-btn" @tap="resetSendCount(u)">重置发信</view>
          <view v-if="u.isDel === 1" class="act-btn ok" @tap="restoreUser(u)">恢复</view>
          <view v-else-if="u.type !== 0" class="act-btn warn" @tap="toggleBan(u)">
            {{ u.status === 1 ? '解封' : '封禁' }}
          </view>
          <view v-if="u.type !== 0" class="act-btn danger" @tap="removeUser(u)">{{ $t('delete') }}</view>
        </view>
      </view>

      <view v-if="users.length < total" class="load-more" @tap="loadMore">
        <text>{{ loading ? $t('loadingMoreEmails') : $t('loadMoreEmails') }}</text>
      </view>
    </view>

    <!-- 添加用户弹窗 -->
    <view v-if="showAdd" class="xi-modal-mask" @tap="showAdd = false">
      <view class="xi-modal-card" @tap.stop>
        <view class="xi-modal-header">
          <text>{{ $t('addUser') }}</text>
          <text @tap="showAdd = false">✕</text>
        </view>
        <view class="xi-modal-body modal-col">
          <view class="email-row">
            <input v-model="addForm.prefix" class="prefix-in" :placeholder="$t('emailAccount')" />
            <picker :range="domainList" :value="domainIdx" @change="addForm.suffix = domainList[$event.detail.value]">
              <view class="suffix-in">{{ addForm.suffix }} ▾</view>
            </picker>
          </view>
          <input v-model="addForm.password" class="xi-input" password :placeholder="$t('password')" />
          <picker :range="roleNames" :value="addRoleIdx" @change="onPickAddRole">
            <view class="xi-input picker-line">角色：{{ roleNames[addRoleIdx] || '选择角色' }}</view>
          </picker>
        </view>
        <view class="xi-modal-footer">
          <view class="xi-btn xi-btn-sm" @tap="showAdd = false">{{ $t('cancel') }}</view>
          <view class="xi-btn xi-btn-primary xi-btn-sm" @tap="submitAddUser">{{ $t('add') }}</view>
        </view>
      </view>
    </view>

    <!-- 修改密码弹窗 -->
    <view v-if="showPwd" class="xi-modal-mask" @tap="showPwd = false">
      <view class="xi-modal-card" @tap.stop>
        <view class="xi-modal-header">
          <text>修改密码 · {{ editingUser?.email }}</text>
          <text @tap="showPwd = false">✕</text>
        </view>
        <view class="xi-modal-body">
          <input v-model="newPwd" class="xi-input" password :placeholder="$t('newPassword')" />
        </view>
        <view class="xi-modal-footer">
          <view class="xi-btn xi-btn-sm" @tap="showPwd = false">{{ $t('cancel') }}</view>
          <view class="xi-btn xi-btn-primary xi-btn-sm" @tap="submitPwd">{{ $t('save') }}</view>
        </view>
      </view>
    </view>

    <!-- 修改角色弹窗 -->
    <view v-if="showRole" class="xi-modal-mask" @tap="showRole = false">
      <view class="xi-modal-card" @tap.stop>
        <view class="xi-modal-header">
          <text>修改角色 · {{ editingUser?.email }}</text>
          <text @tap="showRole = false">✕</text>
        </view>
        <view class="xi-modal-body role-list">
          <view
            v-for="r in roles"
            :key="r.roleId"
            class="role-opt"
            :class="{ active: pickedRoleId === r.roleId }"
            @tap="pickedRoleId = r.roleId"
          >
            <text>{{ r.name }}</text>
            <text v-if="pickedRoleId === r.roleId">✓</text>
          </view>
        </view>
        <view class="xi-modal-footer">
          <view class="xi-btn xi-btn-sm" @tap="showRole = false">{{ $t('cancel') }}</view>
          <view class="xi-btn xi-btn-primary xi-btn-sm" @tap="submitRole">{{ $t('save') }}</view>
        </view>
      </view>
    </view>

    <!-- 查看名下邮箱弹窗 -->
    <view v-if="showAccounts" class="xi-modal-mask" @tap="showAccounts = false">
      <view class="xi-modal-card" @tap.stop>
        <view class="xi-modal-header">
          <text>名下邮箱 · {{ editingUser?.email }}</text>
          <text @tap="showAccounts = false">✕</text>
        </view>
        <scroll-view scroll-y class="xi-modal-body acc-modal-list">
          <view v-if="!userAccounts.length" class="xi-empty"><text>暂无子邮箱</text></view>
          <view v-for="a in userAccounts" :key="a.accountId" class="sub-acc-row">
            <text class="sub-acc-email" @tap="copyText(a.email, $t('copySuccessMsg'))">{{ a.email }}</text>
            <text class="sub-acc-del" @tap="delSubAccount(a)">删除</text>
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
  userList,
  userAdd,
  userSetPwd,
  userSetStatus,
  userSetType,
  userDelete,
  userResetSendCount,
  userRestore,
  userAllAccount,
  userDeleteAccount,
  roleSelectUse,
} from '@/api/admin.js'
import { useSettingStore } from '@/stores/setting.js'
import { fromNow } from '@/utils/day.js'
import { isEmail } from '@/utils/verify.js'
import { buildThemeClass } from '@/utils/appearance.js'
import { copyText, ensureAppReady, showConfirm, showToast } from '@/utils/app-init.js'

const { t } = useI18n()
const settingStore = useSettingStore()
const themeClass = computed(() => buildThemeClass(settingStore.activeColorTheme, settingStore.dark))
const domainList = computed(() => settingStore.domainList || [])

const statusOptions = computed(() => [
  { label: t('all'), value: 'all' },
  { label: t('normal'), value: 'normal' },
  { label: t('banned'), value: 'ban' },
  { label: t('deleted'), value: 'del' },
])

const query = reactive({ email: '', status: 'all', timeSort: 0, num: 1, size: 20 })
const users = ref([])
const total = ref(0)
const loading = ref(false)
const roles = ref([])

const showAdd = ref(false)
const addForm = reactive({ prefix: '', suffix: '', password: '', type: null })
const showPwd = ref(false)
const newPwd = ref('')
const showRole = ref(false)
const pickedRoleId = ref(null)
const showAccounts = ref(false)
const userAccounts = ref([])
const editingUser = ref(null)

const domainIdx = computed(() => Math.max(0, domainList.value.indexOf(addForm.suffix)))
const roleNames = computed(() => roles.value.map((r) => r.name))
const addRoleIdx = computed(() => Math.max(0, roles.value.findIndex((r) => r.roleId === addForm.type)))

onShow(async () => {
  const ok = await ensureAppReady({ requireAuth: true })
  if (!ok) return
  if (!addForm.suffix && domainList.value.length) addForm.suffix = domainList.value[0]
  if (!roles.value.length) {
    roles.value = (await roleSelectUse()) || []
    if (roles.value.length && !addForm.type) addForm.type = roles.value[0].roleId
  }
  await fetchUsers(true)
})

async function fetchUsers(reset = false) {
  if (reset) query.num = 1
  loading.value = true
  try {
    const data = await userList({
      email: query.email.trim(),
      status: query.status,
      timeSort: query.timeSort,
      num: query.num,
      size: query.size,
    })
    const rows = data?.list || []
    if (reset) users.value = rows
    else users.value.push(...rows)
    total.value = Number(data?.total ?? users.value.length)
  } finally {
    loading.value = false
  }
}

function searchUsers() {
  fetchUsers(true)
}

function setStatus(val) {
  query.status = val
  fetchUsers(true)
}

function setSort(val) {
  query.timeSort = val
  fetchUsers(true)
}

function loadMore() {
  query.num += 1
  fetchUsers(false)
}

function openAddUser() {
  addForm.prefix = ''
  addForm.password = ''
  addForm.suffix = addForm.suffix || domainList.value[0] || ''
  addForm.type = roles.value[0]?.roleId || null
  showAdd.value = true
}

function onPickAddRole(e) {
  const idx = Number(e.detail.value || 0)
  if (roles.value[idx]) addForm.type = roles.value[idx].roleId
}

async function submitAddUser() {
  const email = addForm.prefix.trim() + addForm.suffix
  if (!isEmail(email)) return showToast(t('notEmailMsg'))
  if (!addForm.password || addForm.password.length < 6) return showToast(t('pwdLengthMsg'))
  await userAdd({ email, password: addForm.password, type: addForm.type })
  showAdd.value = false
  showToast(t('addSuccessMsg'), 'success')
  fetchUsers(true)
}

function openPwdModal(u) {
  editingUser.value = u
  newPwd.value = ''
  showPwd.value = true
}

async function submitPwd() {
  if (!newPwd.value || newPwd.value.length < 6) return showToast(t('pwdLengthMsg'))
  await userSetPwd({ userId: editingUser.value.userId, password: newPwd.value })
  showPwd.value = false
  showToast(t('saveSuccessMsg'), 'success')
}

function openRoleModal(u) {
  editingUser.value = u
  pickedRoleId.value = u.type
  showRole.value = true
}

async function submitRole() {
  await userSetType({ userId: editingUser.value.userId, type: pickedRoleId.value })
  showRole.value = false
  showToast(t('saveSuccessMsg'), 'success')
  fetchUsers(true)
}

async function resetSendCount(u) {
  await userResetSendCount(u.userId)
  u.sendCount = 0
  showToast(t('setSuccess'), 'success')
}

async function toggleBan(u) {
  const next = u.status === 1 ? 0 : 1
  await userSetStatus({ userId: u.userId, status: next })
  u.status = next
  showToast(t('setSuccess'), 'success')
}

async function restoreUser(u) {
  await userRestore(u.userId, 0)
  showToast(t('setSuccess'), 'success')
  fetchUsers(true)
}

async function removeUser(u) {
  const ok = await showConfirm(t('delConfirm', { msg: u.email }), t('warning'))
  if (!ok) return
  await userDelete([u.userId])
  showToast(t('delSuccessMsg'), 'success')
  fetchUsers(true)
}

async function openUserAccounts(u) {
  editingUser.value = u
  showAccounts.value = true
  const data = await userAllAccount(u.userId, 1, 50)
  userAccounts.value = data?.list || data || []
}

async function delSubAccount(acc) {
  const ok = await showConfirm(t('delConfirm', { msg: acc.email }))
  if (!ok) return
  await userDeleteAccount(acc.accountId)
  userAccounts.value = userAccounts.value.filter((a) => a.accountId !== acc.accountId)
  showToast(t('delSuccessMsg'), 'success')
}
</script>

<style lang="scss" scoped>
.nav-act {
  font-size: 25rpx;
  color: var(--xi-primary);
  font-weight: 600;
}

.filter-bar {
  padding: 16rpx 24rpx;
  background-color: var(--xi-surface);
  border-bottom: 1px solid var(--xi-border-light);
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}

.search-line {
  display: flex;
  gap: 12rpx;
}

.search-input {
  flex: 1;
}

.pills-scroll {
  white-space: nowrap;
}

.pills-row {
  display: inline-flex;
  gap: 10rpx;
}

.pill {
  padding: 8rpx 20rpx;
  border-radius: 999rpx;
  background-color: var(--xi-surface-2);
  border: 1px solid var(--xi-border);
  font-size: 23rpx;
  color: var(--xi-text-2);

  &.active {
    background-color: var(--xi-primary-soft);
    border-color: var(--xi-primary-border);
    color: var(--xi-primary);
    font-weight: 700;
  }
}

.count-tip {
  font-size: 22rpx;
  color: var(--xi-text-3);
}

.loading-box {
  padding: 100rpx 0;
  text-align: center;
  color: var(--xi-text-3);
}

.user-list {
  padding: 20rpx 24rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.user-card {
  padding: 22rpx 24rpx;
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}

.user-head {
  display: flex;
  justify-content: space-between;
  gap: 12rpx;
}

.user-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.user-email {
  font-size: 28rpx;
  font-weight: 700;
  color: var(--xi-text);
  word-break: break-all;
}

.tag-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
}

.user-date {
  font-size: 22rpx;
  color: var(--xi-text-3);
  flex-shrink: 0;
}

.user-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 18rpx;
  font-size: 23rpx;
  color: var(--xi-text-2);
}

.user-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}

.act-btn {
  padding: 8rpx 16rpx;
  border-radius: 10rpx;
  background-color: var(--xi-surface-2);
  border: 1px solid var(--xi-border);
  font-size: 22rpx;
  color: var(--xi-text-2);
  font-weight: 600;

  &.warn {
    color: var(--xi-warning);
    background-color: var(--xi-warning-soft);
  }
  &.danger {
    color: var(--xi-danger);
    background-color: var(--xi-danger-soft);
  }
  &.ok {
    color: var(--xi-success);
    background-color: var(--xi-success-soft);
  }
}

.load-more {
  text-align: center;
  padding: 24rpx 0;
  color: var(--xi-primary);
  font-size: 25rpx;
}

.modal-col {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.email-row {
  display: flex;
  border: 1px solid var(--xi-border);
  border-radius: 14rpx;
  background-color: var(--xi-surface-2);
  overflow: hidden;
}

.prefix-in {
  flex: 1;
  height: 76rpx;
  padding: 0 18rpx;
  font-size: 26rpx;
}

.suffix-in {
  height: 76rpx;
  line-height: 76rpx;
  padding: 0 18rpx;
  background-color: var(--xi-surface);
  border-left: 1px solid var(--xi-border);
  font-size: 24rpx;
}

.picker-line {
  display: flex;
  align-items: center;
}

.role-list,
.acc-modal-list {
  max-height: 50vh;
}

.role-opt {
  display: flex;
  justify-content: space-between;
  padding: 20rpx 16rpx;
  border-bottom: 1px solid var(--xi-border-light);

  &.active {
    background-color: var(--xi-primary-soft);
    color: var(--xi-primary);
    font-weight: 700;
    border-radius: 12rpx;
  }
}

.sub-acc-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 18rpx 8rpx;
  border-bottom: 1px solid var(--xi-border-light);
}

.sub-acc-email {
  font-size: 25rpx;
  color: var(--xi-text);
}

.sub-acc-del {
  font-size: 24rpx;
  color: var(--xi-danger);
}
</style>
