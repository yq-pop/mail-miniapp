import { defineStore } from 'pinia'
import { accountList } from '@/api/account.js'

export const useAccountStore = defineStore('account', {
  state: () => ({
    currentAccountId: 0,
    currentAccount: {},
    accounts: [],
    noMore: false,
    loading: false,
  }),
  actions: {
    setCurrentAccount(account) {
      if (!account) return
      this.currentAccountId = account.accountId
      this.currentAccount = account
    },
    async loadAccounts(reset = false) {
      if (this.loading) return this.accounts
      if (!reset && this.noMore) return this.accounts
      this.loading = true
      try {
        const last = !reset && this.accounts.length > 0 ? this.accounts[this.accounts.length - 1] : null
        const accountId = last ? last.accountId : 0
        const lastSort = last ? last.sort : null
        const size = 30
        const list = (await accountList(accountId, size, lastSort)) || []
        if (reset) {
          this.accounts = list
        } else {
          this.accounts = [...this.accounts, ...list]
        }
        this.noMore = list.length < size
        if (!this.currentAccountId && this.accounts.length > 0) {
          this.setCurrentAccount(this.accounts[0])
        } else if (this.currentAccountId) {
          const matched = this.accounts.find((a) => a.accountId === this.currentAccountId)
          if (matched) this.currentAccount = matched
        }
        return list
      } finally {
        this.loading = false
      }
    },
    clear() {
      this.currentAccountId = 0
      this.currentAccount = {}
      this.accounts = []
      this.noMore = false
    },
  },
})
