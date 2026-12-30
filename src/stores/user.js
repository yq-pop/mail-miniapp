import { defineStore } from 'pinia'
import { loginUserInfo } from '@/api/my.js'
import { removeStorage } from '@/utils/storage.js'

export const useUserStore = defineStore('user', {
  state: () => ({
    user: {},
    loaded: false,
  }),
  getters: {
    permKeys: (state) => state.user?.permKeys || [],
    isAdmin: (state) => {
      const keys = state.user?.permKeys || []
      return keys.includes('*') || state.user?.type === 0
    },
  },
  actions: {
    hasPerm(permKey) {
      const keys = this.user?.permKeys || []
      if (keys.includes('*')) return true
      if (Array.isArray(permKey)) {
        return permKey.some((k) => keys.includes(k))
      }
      return keys.includes(permKey)
    },
    async fetchUserInfo() {
      const user = await loginUserInfo()
      this.user = user || {}
      this.loaded = true
      return user
    },
    clear() {
      this.user = {}
      this.loaded = false
      removeStorage('token')
    },
  },
})
