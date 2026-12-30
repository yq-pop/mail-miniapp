import { createI18n } from 'vue-i18n'
import zh from './zh.js'
import en from './en.js'
import { getStorage } from '@/utils/storage.js'

const defaultLocale = getStorage('lang', 'zh') === 'en' ? 'en' : 'zh'

const i18n = createI18n({
  legacy: false,
  locale: defaultLocale,
  fallbackLocale: 'zh',
  messages: { zh, en },
})

export function setI18nLocale(lang) {
  i18n.global.locale.value = lang === 'en' ? 'en' : 'zh'
}

export default i18n
