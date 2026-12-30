<template>
  <view :class="['xi-page', themeClass]">
    <XiNavBar :title="$t('analytics')" :show-back="true">
      <template #right>
        <text class="nav-act" @tap="loadAll">{{ $t('refresh') }}</text>
      </template>
    </XiNavBar>

    <view v-if="loading" class="loading-box">
      <text>{{ $t('loadingMailContent') }}</text>
    </view>

    <view v-else class="dash-body xi-safe-bottom">
      <!-- 四大核心数字卡片 -->
      <view class="stat-grid">
        <view class="xi-card stat-card">
          <text class="stat-label">{{ $t('totalReceived') }}</text>
          <text class="stat-num">{{ stats.receiveTotal }}</text>
          <view class="stat-sub">
            <text class="ok">{{ $t('active') }} {{ stats.normalReceiveTotal }}</text>
            <text class="del">{{ $t('deleted') }} {{ stats.delReceiveTotal }}</text>
          </view>
        </view>

        <view class="xi-card stat-card">
          <text class="stat-label">{{ $t('totalSent') }}</text>
          <text class="stat-num">{{ stats.sendTotal }}</text>
          <view class="stat-sub">
            <text class="ok">{{ $t('active') }} {{ stats.normalSendTotal }}</text>
            <text class="del">{{ $t('deleted') }} {{ stats.delSendTotal }}</text>
          </view>
        </view>

        <view class="xi-card stat-card">
          <text class="stat-label">{{ $t('totalMailboxes') }}</text>
          <text class="stat-num">{{ stats.accountTotal }}</text>
          <view class="stat-sub">
            <text class="ok">{{ $t('active') }} {{ stats.normalAccountTotal }}</text>
            <text class="del">{{ $t('deleted') }} {{ stats.delAccountTotal }}</text>
          </view>
        </view>

        <view class="xi-card stat-card">
          <text class="stat-label">{{ $t('totalUsers') }}</text>
          <text class="stat-num">{{ stats.userTotal }}</text>
          <view class="stat-sub">
            <text class="ok">{{ $t('active') }} {{ stats.normalUserTotal }}</text>
            <text class="del">{{ $t('deleted') }} {{ stats.delUserTotal }}</text>
          </view>
        </view>
      </view>

      <!-- 今日发信进度 -->
      <view class="xi-card chart-card">
        <view class="card-head">
          <text class="card-title">{{ $t('sentToday') }}</text>
          <text class="today-val">{{ daySendTotal }}</text>
        </view>
        <view class="progress-track">
          <view class="progress-fill" :style="{ width: todayRatio + '%' }" />
        </view>
      </view>

      <!-- 发件来源分布 Top 10 -->
      <view class="xi-card chart-card">
        <text class="card-title">{{ $t('emailSource') }}</text>
        <view v-if="!senderRatio.length" class="empty-mini">暂无来源数据</view>
        <view v-else class="rank-list">
          <view v-for="(item, idx) in senderRatio" :key="item.name + idx" class="rank-item">
            <view class="rank-top">
              <text class="rank-name">{{ item.name || '未知来源' }}</text>
              <text class="rank-count">{{ item.total }}</text>
            </view>
            <view class="bar-track">
              <view
                class="bar-fill"
                :style="{ width: calcPercent(item.total, maxSenderTotal) + '%' }"
              />
            </view>
          </view>
        </view>
      </view>

      <!-- 近期邮件收发增长 -->
      <view class="xi-card chart-card">
        <view class="card-head">
          <text class="card-title">{{ $t('emailGrowth') }}</text>
          <view class="legend">
            <text class="leg-in">● 收件</text>
            <text class="leg-out">● 发件</text>
          </view>
        </view>
        <view class="day-bars">
          <view v-for="d in emailDays" :key="d.date" class="day-col">
            <view class="bars-pair">
              <view
                class="bar-v in"
                :style="{ height: Math.max(8, calcPercent(d.receive, maxEmailDay) * 1.6) + 'rpx' }"
              />
              <view
                class="bar-v out"
                :style="{ height: Math.max(8, calcPercent(d.send, maxEmailDay) * 1.6) + 'rpx' }"
              />
            </view>
            <text class="day-num">{{ d.receive }}/{{ d.send }}</text>
            <text class="day-lbl">{{ d.label }}</text>
          </view>
        </view>
      </view>

      <!-- 近期用户增长 -->
      <view class="xi-card chart-card">
        <text class="card-title">{{ $t('userGrowth') }}</text>
        <view class="day-bars">
          <view v-for="u in userDays" :key="u.date" class="day-col">
            <view class="bars-pair">
              <view
                class="bar-v user"
                :style="{ height: Math.max(8, calcPercent(u.total, maxUserDay) * 1.6) + 'rpx' }"
              />
            </view>
            <text class="day-num">{{ u.total }}</text>
            <text class="day-lbl">{{ u.label }}</text>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onShow, onHide } from '@dcloudio/uni-app'
import dayjs from 'dayjs'
import XiNavBar from '@/components/XiNavBar.vue'
import { analysisEcharts, analysisGrowth } from '@/api/admin.js'
import { useSettingStore } from '@/stores/setting.js'
import { buildThemeClass } from '@/utils/appearance.js'
import { ensureAppReady } from '@/utils/app-init.js'

const settingStore = useSettingStore()
const themeClass = computed(() => buildThemeClass(settingStore.activeColorTheme, settingStore.dark))

const loading = ref(true)
const daySendTotal = ref(0)
const senderRatio = ref([])
const userDays = ref([])
const emailDays = ref([])
let growthTimer = null

const stats = reactive({
  receiveTotal: 0,
  sendTotal: 0,
  accountTotal: 0,
  userTotal: 0,
  normalReceiveTotal: 0,
  normalSendTotal: 0,
  normalAccountTotal: 0,
  normalUserTotal: 0,
  delReceiveTotal: 0,
  delSendTotal: 0,
  delAccountTotal: 0,
  delUserTotal: 0,
})

const todayRatio = computed(() => Math.min(100, Math.round((daySendTotal.value / 100) * 100)))
const maxSenderTotal = computed(() => Math.max(1, ...senderRatio.value.map((i) => i.total || 0)))
const maxUserDay = computed(() => Math.max(1, ...userDays.value.map((i) => i.total || 0)))
const maxEmailDay = computed(() =>
  Math.max(1, ...emailDays.value.flatMap((i) => [i.receive || 0, i.send || 0]))
)

function getTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai'
  } catch {
    return 'Asia/Shanghai'
  }
}

function calcPercent(val, max) {
  if (!max) return 0
  return Math.min(100, Math.round(((val || 0) / max) * 100))
}

function applyGrowth(data) {
  const uList = data?.userDayCount || []
  userDays.value = uList.slice(-7).map((item) => ({
    date: item.date,
    label: dayjs(item.date).format('M.D'),
    total: Number(item.total || 0),
  }))

  const recList = data?.emailDayCount?.receiveDayCount || []
  const sendList = data?.emailDayCount?.sendDayCount || []
  const sendMap = new Map(sendList.map((s) => [s.date, Number(s.total || 0)]))
  emailDays.value = recList.slice(-7).map((item) => ({
    date: item.date,
    label: dayjs(item.date).format('M.D'),
    receive: Number(item.total || 0),
    send: sendMap.get(item.date) || 0,
  }))
}

async function loadAll() {
  loading.value = true
  try {
    const data = await analysisEcharts(getTimeZone())
    Object.assign(stats, data?.numberCount || {})
    daySendTotal.value = Number(data?.daySendTotal || 0)
    senderRatio.value = (data?.receiveRatio?.nameRatio || []).slice(0, 8)
    applyGrowth(data)
  } finally {
    loading.value = false
  }
}

onShow(async () => {
  const ok = await ensureAppReady({ requireAuth: true })
  if (!ok) return
  await loadAll()
  if (!growthTimer) {
    growthTimer = setInterval(async () => {
      try {
        const g = await analysisGrowth(getTimeZone())
        applyGrowth(g)
      } catch {
        // 忽略定时刷新错误
      }
    }, 15000)
  }
})

onHide(() => {
  if (growthTimer) {
    clearInterval(growthTimer)
    growthTimer = null
  }
})
</script>

<style lang="scss" scoped>
.nav-act {
  font-size: 25rpx;
  color: var(--xi-primary);
  font-weight: 600;
}

.loading-box {
  padding: 100rpx 0;
  text-align: center;
  color: var(--xi-text-3);
}

.dash-body {
  padding: 20rpx 24rpx;
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16rpx;
}

.stat-card {
  padding: 24rpx;
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.stat-label {
  font-size: 24rpx;
  color: var(--xi-text-2);
}

.stat-num {
  font-size: 46rpx;
  font-weight: 800;
  color: var(--xi-text);
}

.stat-sub {
  display: flex;
  justify-content: space-between;
  font-size: 21rpx;

  .ok {
    color: var(--xi-success);
  }
  .del {
    color: var(--xi-text-3);
  }
}

.chart-card {
  padding: 26rpx 24rpx;
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}

.card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-title {
  font-size: 29rpx;
  font-weight: 800;
  color: var(--xi-text);
}

.today-val {
  font-size: 36rpx;
  font-weight: 800;
  color: var(--xi-primary);
}

.progress-track {
  height: 18rpx;
  border-radius: 999rpx;
  background-color: var(--xi-surface-2);
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  border-radius: 999rpx;
  background: var(--xi-gradient);
}

.empty-mini {
  font-size: 24rpx;
  color: var(--xi-text-3);
  padding: 20rpx 0;
}

.rank-list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.rank-item {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.rank-top {
  display: flex;
  justify-content: space-between;
  font-size: 24rpx;
}

.rank-name {
  color: var(--xi-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 78%;
}

.rank-count {
  color: var(--xi-text-2);
  font-weight: 700;
}

.bar-track {
  height: 12rpx;
  border-radius: 999rpx;
  background-color: var(--xi-surface-2);
  overflow: hidden;
}

.bar-fill {
  height: 100%;
  border-radius: 999rpx;
  background: var(--xi-gradient);
}

.legend {
  display: flex;
  gap: 14rpx;
  font-size: 22rpx;
}

.leg-in {
  color: var(--xi-primary);
}

.leg-out {
  color: var(--xi-success);
}

.day-bars {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 8rpx;
  padding-top: 20rpx;
}

.day-col {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
}

.bars-pair {
  height: 180rpx;
  display: flex;
  align-items: flex-end;
  gap: 6rpx;
}

.bar-v {
  width: 18rpx;
  border-radius: 8rpx 8rpx 0 0;

  &.in {
    background-color: var(--xi-primary);
  }
  &.out {
    background-color: var(--xi-success);
  }
  &.user {
    width: 28rpx;
    background: var(--xi-gradient);
  }
}

.day-num {
  font-size: 19rpx;
  color: var(--xi-text-2);
}

.day-lbl {
  font-size: 21rpx;
  color: var(--xi-text-3);
}
</style>
