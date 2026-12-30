<template>
  <view :class="['xi-page', themeClass]">
    <XiNavBar :title="$t('permissions')" :show-back="true">
      <template #right>
        <text class="nav-act" @tap="openAddRole">+ {{ $t('add') }}</text>
      </template>
    </XiNavBar>

    <view class="role-list xi-safe-bottom">
      <view v-for="r in roles" :key="r.roleId" class="xi-card role-card">
        <view class="role-top">
          <view class="role-title-row">
            <text class="role-name">{{ r.name }}</text>
            <text v-if="r.isDefault" class="xi-tag">{{ $t('default') }}</text>
          </view>
          <text class="role-sort">{{ $t('order') }}: {{ r.sort }}</text>
        </view>

        <text v-if="r.description" class="role-desc">{{ r.description }}</text>

        <view class="role-meta">
          <text>发信策略: {{ r.sendType || 'count' }} ({{ r.sendCount ?? '∞' }})</text>
          <text>邮箱上限: {{ r.accountCount ?? '∞' }}</text>
        </view>

        <view class="role-actions">
          <view class="act-btn" @tap="openEditRole(r)">{{ $t('change') }}</view>
          <view v-if="!r.isDefault" class="act-btn" @tap="setDefault(r)">设为默认</view>
          <view v-if="!r.isDefault" class="act-btn danger" @tap="delRole(r)">{{ $t('delete') }}</view>
        </view>
      </view>
    </view>

    <!-- 新增/编辑角色弹窗 -->
    <view v-if="showModal" class="xi-modal-mask" @tap="showModal = false">
      <view class="xi-modal-card role-modal" @tap.stop>
        <view class="xi-modal-header">
          <text>{{ isEdit ? $t('changeRoleTitle') : $t('addRoleTitle') }}</text>
          <text @tap="showModal = false">✕</text>
        </view>

        <scroll-view scroll-y class="xi-modal-body modal-scroll">
          <view class="form-col">
            <input v-model="form.name" class="xi-input" :maxlength="12" :placeholder="$t('roleName')" />
            <input v-model="form.description" class="xi-input" :maxlength="30" :placeholder="$t('description')" />
            <input v-model="form.sort" class="xi-input" type="number" :placeholder="$t('order')" />
            <input
              v-model="form.banEmailText"
              class="xi-input"
              placeholder="邮件拦截地址/域名（逗号分隔）"
            />
            <input
              v-model="form.availDomainText"
              class="xi-input"
              placeholder="可用域名（逗号分隔，留空不限）"
            />

            <view class="quota-box">
              <text class="sub-label">发信限制模式</text>
              <view class="seg-row">
                <view
                  v-for="st in sendTypes"
                  :key="st.value"
                  class="seg-chip"
                  :class="{ active: form.sendType === st.value }"
                  @tap="form.sendType = st.value"
                >
                  {{ st.label }}
                </view>
              </view>
              <input
                v-if="form.sendType === 'count' || form.sendType === 'day'"
                v-model="form.sendCount"
                class="xi-input"
                type="number"
                placeholder="发信次数限制（留空无限）"
              />
              <input
                v-model="form.accountCount"
                class="xi-input"
                type="number"
                placeholder="可创建邮箱总数（留空无限）"
              />
            </view>

            <view class="perm-box">
              <text class="sub-label">权限列表 ({{ form.permIds.length }})</text>
              <view v-for="group in permTree" :key="group.permId" class="perm-group">
                <view class="perm-parent" @tap="togglePermGroup(group)">
                  <text class="perm-check">{{ isGroupChecked(group) ? '☑' : '☐' }}</text>
                  <text class="perm-name">{{ group.name }}</text>
                </view>
                <view v-if="group.children && group.children.length" class="perm-children">
                  <view
                    v-for="child in group.children"
                    :key="child.permId"
                    class="perm-child"
                    :class="{ on: form.permIds.includes(child.permId) }"
                    @tap="togglePerm(child.permId)"
                  >
                    <text>{{ form.permIds.includes(child.permId) ? '☑' : '☐' }} {{ child.name }}</text>
                  </view>
                </view>
              </view>
            </view>
          </view>
        </scroll-view>

        <view class="xi-modal-footer">
          <view class="xi-btn xi-btn-sm" @tap="showModal = false">{{ $t('cancel') }}</view>
          <view class="xi-btn xi-btn-primary xi-btn-sm" @tap="submitRole">{{ $t('save') }}</view>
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
import { roleList, rolePermTree, roleAdd, roleSet, roleDelete, roleSetDefault } from '@/api/admin.js'
import { useSettingStore } from '@/stores/setting.js'
import { buildThemeClass } from '@/utils/appearance.js'
import { ensureAppReady, showConfirm, showToast } from '@/utils/app-init.js'

const { t } = useI18n()
const settingStore = useSettingStore()
const themeClass = computed(() => buildThemeClass(settingStore.activeColorTheme, settingStore.dark))

const sendTypes = computed(() => [
  { label: t('total'), value: 'count' },
  { label: t('daily'), value: 'day' },
  { label: t('internal'), value: 'internal' },
  { label: t('btnBan'), value: 'ban' },
])

const roles = ref([])
const permTree = ref([])
const showModal = ref(false)
const isEdit = ref(false)

const form = reactive({
  roleId: null,
  name: '',
  description: '',
  sort: 0,
  sendType: 'count',
  sendCount: '',
  accountCount: '',
  banEmailText: '',
  availDomainText: '',
  permIds: [],
})

onShow(async () => {
  const ok = await ensureAppReady({ requireAuth: true })
  if (!ok) return
  await loadData()
})

async function loadData() {
  const [listRes, treeRes] = await Promise.all([roleList(), rolePermTree()])
  roles.value = listRes || []
  permTree.value = treeRes || []
}

function openAddRole() {
  isEdit.value = false
  form.roleId = null
  form.name = ''
  form.description = ''
  form.sort = 0
  form.sendType = 'count'
  form.sendCount = ''
  form.accountCount = ''
  form.banEmailText = ''
  form.availDomainText = ''
  form.permIds = []
  showModal.value = true
}

function openEditRole(r) {
  isEdit.value = true
  form.roleId = r.roleId
  form.name = r.name || ''
  form.description = r.description || ''
  form.sort = r.sort ?? 0
  form.sendType = r.sendType || 'count'
  form.sendCount = r.sendCount != null ? String(r.sendCount) : ''
  form.accountCount = r.accountCount != null ? String(r.accountCount) : ''
  form.banEmailText = Array.isArray(r.banEmail) ? r.banEmail.join(', ') : ''
  form.availDomainText = Array.isArray(r.availDomain) ? r.availDomain.join(', ') : ''
  form.permIds = [...(r.permIds || [])]
  showModal.value = true
}

function togglePerm(id) {
  const idx = form.permIds.indexOf(id)
  if (idx >= 0) form.permIds.splice(idx, 1)
  else form.permIds.push(id)
}

function isGroupChecked(group) {
  if (!group.children?.length) return form.permIds.includes(group.permId)
  return group.children.every((c) => form.permIds.includes(c.permId))
}

function togglePermGroup(group) {
  const childIds = (group.children || []).map((c) => c.permId)
  if (!childIds.length) {
    togglePerm(group.permId)
    return
  }
  if (isGroupChecked(group)) {
    form.permIds = form.permIds.filter((id) => !childIds.includes(id))
  } else {
    childIds.forEach((id) => {
      if (!form.permIds.includes(id)) form.permIds.push(id)
    })
  }
}

async function submitRole() {
  if (!form.name.trim()) return showToast(t('emptyRoleNameMsg'))
  const splitList = (str) =>
    String(str || '')
      .split(/[,，\s]+/)
      .map((s) => s.trim())
      .filter(Boolean)

  const payload = {
    roleId: form.roleId,
    name: form.name.trim(),
    description: form.description.trim(),
    sort: Number(form.sort || 0),
    sendType: form.sendType,
    sendCount: form.sendCount === '' ? null : Number(form.sendCount),
    accountCount: form.accountCount === '' ? null : Number(form.accountCount),
    banEmail: splitList(form.banEmailText),
    availDomain: splitList(form.availDomainText),
    permIds: form.permIds,
  }
  if (isEdit.value) await roleSet(payload)
  else await roleAdd(payload)
  showModal.value = false
  showToast(t('saveSuccessMsg'), 'success')
  loadData()
}

async function setDefault(r) {
  await roleSetDefault(r.roleId)
  showToast(t('setSuccess'), 'success')
  loadData()
}

async function delRole(r) {
  const ok = await showConfirm(t('delConfirm', { msg: r.name }), t('warning'))
  if (!ok) return
  await roleDelete(r.roleId)
  showToast(t('delSuccessMsg'), 'success')
  loadData()
}
</script>

<style lang="scss" scoped>
.nav-act {
  font-size: 25rpx;
  color: var(--xi-primary);
  font-weight: 600;
}

.role-list {
  padding: 20rpx 24rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.role-card {
  padding: 24rpx;
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.role-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.role-title-row {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.role-name {
  font-size: 30rpx;
  font-weight: 700;
}

.role-sort {
  font-size: 22rpx;
  color: var(--xi-text-3);
}

.role-desc {
  font-size: 24rpx;
  color: var(--xi-text-2);
}

.role-meta {
  display: flex;
  gap: 20rpx;
  font-size: 23rpx;
  color: var(--xi-text-3);
}

.role-actions {
  display: flex;
  gap: 10rpx;
}

.act-btn {
  padding: 8rpx 18rpx;
  border-radius: 10rpx;
  background-color: var(--xi-surface-2);
  border: 1px solid var(--xi-border);
  font-size: 23rpx;
  font-weight: 600;

  &.danger {
    color: var(--xi-danger);
    background-color: var(--xi-danger-soft);
  }
}

.role-modal {
  max-height: 86vh;
}

.modal-scroll {
  max-height: 62vh;
}

.form-col {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}

.sub-label {
  font-size: 24rpx;
  font-weight: 700;
  color: var(--xi-text-2);
}

.quota-box,
.perm-box {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
  padding-top: 8rpx;
}

.seg-row {
  display: flex;
  gap: 8rpx;
}

.seg-chip {
  flex: 1;
  text-align: center;
  padding: 10rpx 0;
  border-radius: 10rpx;
  background-color: var(--xi-surface-2);
  border: 1px solid var(--xi-border);
  font-size: 22rpx;

  &.active {
    background-color: var(--xi-primary-soft);
    color: var(--xi-primary);
    border-color: var(--xi-primary-border);
    font-weight: 700;
  }
}

.perm-group {
  padding: 14rpx;
  border-radius: 14rpx;
  background-color: var(--xi-surface-2);
}

.perm-parent {
  display: flex;
  align-items: center;
  gap: 8rpx;
  font-size: 26rpx;
  font-weight: 700;
}

.perm-children {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-top: 10rpx;
  padding-left: 14rpx;
}

.perm-child {
  padding: 6rpx 14rpx;
  border-radius: 10rpx;
  background-color: var(--xi-surface);
  font-size: 22rpx;
  color: var(--xi-text-2);

  &.on {
    background-color: var(--xi-primary-soft);
    color: var(--xi-primary);
    font-weight: 600;
  }
}
</style>
