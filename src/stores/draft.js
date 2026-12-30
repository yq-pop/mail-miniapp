import { defineStore } from 'pinia'
import { getJsonStorage, setJsonStorage } from '@/utils/storage.js'

const DRAFT_KEY = 'xi_mail_drafts_v1'
const CONTACTS_KEY = 'xi_recent_contacts_v1'

export const useDraftStore = defineStore('draft', {
  state: () => ({
    drafts: getJsonStorage(DRAFT_KEY, []) || [],
    recentContacts: getJsonStorage(CONTACTS_KEY, []) || [],
    pendingCompose: null,
  }),
  actions: {
    saveDraft(draft) {
      const now = new Date().toISOString()
      const id = draft.draftId || `draft_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
      const entry = {
        ...draft,
        draftId: id,
        createTime: draft.createTime || now,
        updateTime: now,
      }
      const idx = this.drafts.findIndex((d) => d.draftId === id)
      if (idx >= 0) {
        this.drafts.splice(idx, 1, entry)
      } else {
        this.drafts.unshift(entry)
      }
      this.drafts = this.drafts.slice(0, 100)
      setJsonStorage(DRAFT_KEY, this.drafts)
      return entry
    },
    deleteDrafts(draftIds = []) {
      const set = new Set(Array.isArray(draftIds) ? draftIds : [draftIds])
      this.drafts = this.drafts.filter((d) => !set.has(d.draftId))
      setJsonStorage(DRAFT_KEY, this.drafts)
    },
    addRecentContacts(emails = []) {
      const seen = new Set()
      const incoming = []
      for (const item of emails) {
        const clean = String(item || '').trim()
        const key = clean.toLowerCase()
        if (!key || seen.has(key)) continue
        seen.add(key)
        incoming.push(clean)
      }
      const rest = this.recentContacts.filter((e) => !seen.has(String(e).toLowerCase()))
      this.recentContacts = [...incoming, ...rest].slice(0, 500)
      setJsonStorage(CONTACTS_KEY, this.recentContacts)
    },
    removeRecentContacts(emails = []) {
      const del = new Set(emails.map((e) => String(e).toLowerCase()))
      this.recentContacts = this.recentContacts.filter((e) => !del.has(String(e).toLowerCase()))
      setJsonStorage(CONTACTS_KEY, this.recentContacts)
    },
    setPendingCompose(payload) {
      this.pendingCompose = payload
    },
    consumePendingCompose() {
      const payload = this.pendingCompose
      this.pendingCompose = null
      return payload
    },
  },
})
