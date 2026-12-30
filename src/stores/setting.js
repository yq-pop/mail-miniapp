import { defineStore } from 'pinia'
import { websiteConfig } from '@/api/admin.js'
import { getStorage, setStorage } from '@/utils/storage.js'
import {
  getPersonalColorTheme,
  normalizeColorTheme,
  normalizeLayoutMode,
  normalizeLoginTemplate,
  setPersonalColorTheme,
} from '@/utils/appearance.js'
import { setDayLocale } from '@/utils/day.js'

let configLoadingPromise = null

export const useSettingStore = defineStore('setting', {
  state: () => ({
    domainList: [],
    settings: {
      title: 'ZF Mail',
      register: 1,
      manyEmail: 0,
      addEmail: 0,
      autoRefresh: 2,
      send: 0,
      r2Domain: '',
      background: '',
      loginOpacity: 0.95,
      loginDomain: 0,
      regKey: 1,
      minEmailPrefix: 4,
      notice: 1,
      noticeTitle: '',
      noticeContent: '',
      colorTheme: 'indigo',
      layoutMode: 'island',
      loginTemplate: 'editorial',
    },
    lang: getStorage('lang', 'zh') || 'zh',
    dark: getStorage('xi_dark', false) === true || getStorage('xi_dark', '') === 'true',
    personalColorTheme: getPersonalColorTheme(),
    loaded: false,
  }),
  getters: {
    activeColorTheme: (state) =>
      state.personalColorTheme || normalizeColorTheme(state.settings?.colorTheme),
  },
  actions: {
    async loadWebsiteConfig(force = false) {
      if (this.loaded && !force) return this.settings
      if (configLoadingPromise) return configLoadingPromise
      configLoadingPromise = websiteConfig()
        .then((data) => {
          if (data) {
            this.settings = {
              ...this.settings,
              ...data,
              colorTheme: normalizeColorTheme(data.colorTheme),
              layoutMode: normalizeLayoutMode(data.layoutMode),
              loginTemplate: normalizeLoginTemplate(data.loginTemplate),
            }
            this.domainList = Array.isArray(data.domainList) ? data.domainList : []
            this.loaded = true
            // #ifdef H5
            if (typeof document !== 'undefined' && data.title) {
              document.title = data.title
            }
            // #endif
          }
          return data
        })
        .catch((e) => {
          console.error('[setting] loadWebsiteConfig failed', e)
          return null
        })
        .finally(() => {
          configLoadingPromise = null
        })
      return configLoadingPromise
    },
    setLang(nextLang) {
      const val = nextLang === 'en' ? 'en' : 'zh'
      this.lang = val
      setStorage('lang', val)
      setDayLocale(val)
    },
    setDark(nextDark) {
      this.dark = Boolean(nextDark)
      setStorage('xi_dark', this.dark ? 'true' : 'false')
    },
    setPersonalColor(themeId) {
      this.personalColorTheme = setPersonalColorTheme(themeId)
    },
  },
})
