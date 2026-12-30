import { getStorage } from '@/utils/storage.js'
import { useUserStore } from '@/stores/user.js'
import { useSettingStore } from '@/stores/setting.js'
import { useAccountStore } from '@/stores/account.js'

let bootingPromise = null

export async function ensureAppReady({ requireAuth = true } = {}) {
  const token = getStorage('token', '')
  if (!token) {
    if (requireAuth) {
      uni.reLaunch({ url: '/pages/login/index' })
      return false
    }
    const settingStore = useSettingStore()
    if (!settingStore.loaded) {
      settingStore.loadWebsiteConfig()
    }
    return true
  }

  const settingStore = useSettingStore()
  if (!settingStore.loaded) {
    await settingStore.loadWebsiteConfig()
  }

  const userStore = useUserStore()
  const accountStore = useAccountStore()
  if (!userStore.loaded || !userStore.user?.userId) {
    if (!bootingPromise) {
      bootingPromise = userStore
        .fetchUserInfo()
        .then((user) => {
          if (user?.account && !accountStore.currentAccountId) {
            accountStore.setCurrentAccount(user.account)
          }
          if (userStore.hasPerm('account:query') && accountStore.accounts.length === 0) {
            accountStore.loadAccounts(true).catch(() => {})
          }
          return true
        })
        .catch(() => false)
        .finally(() => {
          bootingPromise = null
        })
    }
    return bootingPromise
  }
  return true
}

export function showToast(title, icon = 'none') {
  uni.showToast({ title: String(title || ''), icon, duration: 2000 })
}

export function showConfirm(content, title = '提示') {
  return new Promise((resolve) => {
    uni.showModal({
      title,
      content,
      success(res) {
        resolve(Boolean(res.confirm))
      },
      fail() {
        resolve(false)
      },
    })
  })
}

export function copyText(text, successMsg = '复制成功') {
  uni.setClipboardData({
    data: String(text || ''),
    success() {
      showToast(successMsg, 'success')
    },
  })
}
