import { createI18n } from 'vue-i18n'
import zh from './zh.js'
import en from './en.js'
import { getStorage } from '@/utils/storage.js'

const defaultLocale = getStorage('lang', 'zh') === 'en' ? 'en' : 'zh'

// uni-app mp-weixin 内置的 vue-i18n runtime 裁剪了模板编译器，字符串里的 `{key}` 占位符
// 不会被自动解析；预编译为接收 ctx.named 的消息函数后，H5 与微信小程序端均可完整插值。
function compileMessage(str) {
  if (typeof str !== 'string' || !str.includes('{')) return str
  const tokens = []
  const re = /\{([a-zA-Z0-9_]+)\}/g
  let last = 0
  let match
  while ((match = re.exec(str))) {
    if (match.index > last) tokens.push({ type: 'text', value: str.slice(last, match.index) })
    tokens.push({ type: 'param', key: match[1] })
    last = match.index + match[0].length
  }
  if (last < str.length) tokens.push({ type: 'text', value: str.slice(last) })
  return (ctx) =>
    ctx.normalize(
      tokens.map((tok) => (tok.type === 'text' ? tok.value : ctx.interpolate(ctx.named(tok.key))))
    )
}

function compileMessages(dict) {
  const out = {}
  Object.keys(dict || {}).forEach((k) => {
    const v = dict[k]
    if (typeof v === 'string') {
      out[k] = compileMessage(v)
    } else if (v && typeof v === 'object') {
      out[k] = compileMessages(v)
    } else {
      out[k] = v
    }
  })
  return out
}

const i18n = createI18n({
  legacy: false,
  globalInjection: true,
  locale: defaultLocale,
  fallbackLocale: 'zh',
  messages: {
    zh: compileMessages(zh),
    en: compileMessages(en),
  },
})

export function setI18nLocale(lang) {
  i18n.global.locale.value = lang === 'en' ? 'en' : 'zh'
}

export default i18n
