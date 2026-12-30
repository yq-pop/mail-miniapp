import { defineStore } from 'pinia'
import { EmailUnreadEnum } from '@/enums/index.js'
import { proxyEmailImages, sanitizeEmailHtml } from '@/utils/email-html.js'
import { useSettingStore } from '@/stores/setting.js'

export const useEmailStore = defineStore('email', {
  state: () => ({
    detailMap: {},
    contentData: {
      email: null,
      delType: 'logic',
      showStar: true,
      showReply: true,
      showUnread: false,
      mailbox: 'inbox',
    },
    inboxSearch: {
      text: '',
      type: 'subject',
      startDate: '',
      endDate: '',
    },
    sentSearch: {
      text: '',
      type: 'subject',
      startDate: '',
      endDate: '',
    },
    allEmailSearch: {
      text: '',
      type: 'subject',
      status: 'all',
      startDate: '',
      endDate: '',
    },
    // 跨页面同步信号（星标变更、删除、新发送）
    lastStarChange: { emailId: 0, isStar: 0, ts: 0 },
    lastDeletedIds: { ids: [], ts: 0 },
    lastReadId: { emailId: 0, ts: 0 },
    lastSentTs: 0,
  }),
  actions: {
    processEmailBody(item) {
      if (!item?.emailId) return item
      const settingStore = useSettingStore()
      const r2Domain = settingStore.settings?.r2Domain || ''
      const copy = { ...item }
      if (copy.content) {
        copy.content = sanitizeEmailHtml(copy.content)
        copy.content = proxyEmailImages(copy.content, copy.emailId, r2Domain)
      }
      if (!Array.isArray(copy.attList)) copy.attList = []
      return copy
    },
    applyFullList(list) {
      if (!Array.isArray(list) || !list.length) return
      const currentId = this.contentData.email?.emailId
      for (const raw of list) {
        if (!raw?.emailId) continue
        const item = this.processEmailBody(raw)
        const prev = this.detailMap[item.emailId]
        const keepRead =
          prev?.unread === EmailUnreadEnum.READ ||
          (currentId === item.emailId && this.contentData.email?.unread === EmailUnreadEnum.READ)
        if (keepRead) {
          item.unread = EmailUnreadEnum.READ
        }
        this.detailMap[item.emailId] = item
        if (currentId && item.emailId === currentId) {
          this.contentData.email = item
        }
      }
    },
    fetchTwoPhase(requestFn) {
      return requestFn(0).then((data) => {
        requestFn(1)
          .then((fullData) => {
            const list = Array.isArray(fullData) ? fullData : fullData?.list
            this.applyFullList(list)
          })
          .catch((e) => {
            console.error('[email] full fetch failed', e)
          })
        return data
      })
    },
    openDetail(email, opts = {}) {
      const id = email?.emailId
      const resolved = id && this.detailMap[id] ? this.detailMap[id] : {
        ...email,
        emailId: id || 0,
        content: email?.content || '',
        text: email?.text || '',
        attList: Array.isArray(email?.attList) ? email.attList : [],
        recipient: email?.recipient || '[]',
      }
      this.contentData = {
        email: resolved,
        delType: opts.delType || 'logic',
        showStar: opts.showStar !== undefined ? opts.showStar : true,
        showReply: opts.showReply !== undefined ? opts.showReply : true,
        showUnread: opts.showUnread !== undefined ? opts.showUnread : false,
        mailbox: opts.mailbox || 'inbox',
      }
    },
    notifyStar(emailId, isStar) {
      if (this.detailMap[emailId]) {
        this.detailMap[emailId].isStar = isStar
      }
      if (this.contentData.email?.emailId === emailId) {
        this.contentData.email.isStar = isStar
      }
      this.lastStarChange = { emailId, isStar, ts: Date.now() }
    },
    notifyDeleted(ids) {
      const arr = Array.isArray(ids) ? ids : [ids]
      arr.forEach((id) => {
        delete this.detailMap[id]
      })
      this.lastDeletedIds = { ids: arr, ts: Date.now() }
    },
    notifyRead(emailId) {
      if (this.detailMap[emailId]) {
        this.detailMap[emailId].unread = EmailUnreadEnum.READ
      }
      if (this.contentData.email?.emailId === emailId) {
        this.contentData.email.unread = EmailUnreadEnum.READ
      }
      this.lastReadId = { emailId, ts: Date.now() }
    },
    clear() {
      this.detailMap = {}
      this.contentData.email = null
    },
  },
})
