import { getApiOrigin } from '@/config/env.js'

/**
 * 轻量跨端（小程序无 DOMParser 兼容）HTML 清理与外链图片代理改写：
 * 1. 移除 script/iframe/object/embed/form 与 on* 内联事件处理，消除 XSS
 * 2. 将外部 http(s) 图片 URL 统一改写为 CF Worker 的 /proxy?url=...&emailId=...
 * 3. 将 {{domain}} 替换为对象存储/站点静态域名
 */
export function sanitizeEmailHtml(html) {
  if (!html) return ''
  let out = String(html)
  // 移除危险标签及内容
  out = out.replace(/<(script|iframe|object|embed|applet|meta|base)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
  out = out.replace(/<(script|iframe|object|embed|applet|meta|base|link)\b[^>]*\/?>/gi, '')
  // 移除内联事件与 javascript: 协议
  out = out.replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
  out = out.replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1=$2#$2')
  return out
}

export function toOssDomain(domain) {
  if (!domain) return ''
  let val = String(domain).trim()
  if (!val.startsWith('http://') && !val.startsWith('https://')) {
    val = `https://${val}`
  }
  return val.replace(/\/+$/, '')
}

export function cvtR2Url(key, r2Domain = '') {
  if (!key) return ''
  const str = String(key).trim()
  if (/^https?:\/\//i.test(str)) return str
  const cleaned = str.replace(/^\/+/, '')
  if (!r2Domain) {
    return `${getApiOrigin()}/${cleaned}`
  }
  return `${toOssDomain(r2Domain)}/${cleaned}`
}

export function buildProxyImageUrl(rawUrl, emailId) {
  const original = String(rawUrl || '').trim()
  if (!original || /^(data:|blob:|cid:|#|\/)/i.test(original)) return rawUrl
  const normalized = original.startsWith('//') ? `https:${original}` : original
  if (!/^https?:\/\//i.test(normalized)) return rawUrl
  const origin = getApiOrigin()
  // 已指向当前后端代理则不再二次套娃
  if (normalized.startsWith(`${origin}/proxy?`)) return normalized
  return `${origin}/proxy?url=${encodeURIComponent(normalized)}&emailId=${encodeURIComponent(String(emailId || ''))}`
}

export function proxyEmailImages(html, emailId, r2Domain = '') {
  if (!html) return ''
  let out = String(html)
  const ossPrefix = r2Domain ? `${toOssDomain(r2Domain)}/` : `${getApiOrigin()}/`
  out = out.replace(/\{\{domain\}\}/g, ossPrefix)

  // 将相对 /proxy? 或 /attachments/ 补全为绝对 HTTPS 地址（小程序必须使用绝对 HTTPS URL）
  const origin = getApiOrigin()
  out = out.replace(
    /(\b(?:src|poster|background)\s*=\s*["'])(\/(?:proxy|attachments|static|oss)[^"']*)(["'])/gi,
    (_, p1, rel, p3) => `${p1}${origin}${rel}${p3}`
  )

  if (emailId) {
    // 将外链 img/source/video src 改写走 CF Worker /proxy
    out = out.replace(
      /(<(?:img|source|video|audio)\b[^>]*?\b(?:src|poster|data-src|data-original)\s*=\s*["'])((?:https?:)?\/\/[^"']+)(["'])/gi,
      (_, p1, url, p3) => `${p1}${buildProxyImageUrl(url, emailId)}${p3}`
    )
    // CSS url(...) 中的外链图片改写
    out = out.replace(/url\(\s*(['"]?)((?:https?:)?\/\/[^)'"]+)\1\s*\)/gi, (_, q, url) => {
      return `url(${q}${buildProxyImageUrl(url, emailId)}${q})`
    })
  }
  return out
}

export function stripHtmlToText(html = '') {
  return String(html || '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim()
}

export function parseAddressList(recipient) {
  if (!recipient) return []
  if (Array.isArray(recipient)) {
    return recipient.map((item) => String(item?.address || item || '').trim()).filter(Boolean)
  }
  if (typeof recipient === 'string') {
    const trimmed = recipient.trim()
    if (!trimmed) return []
    try {
      const parsed = JSON.parse(trimmed)
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item?.address || item || '').trim()).filter(Boolean)
      }
      if (parsed && typeof parsed === 'object' && parsed.address) {
        return [String(parsed.address).trim()]
      }
    } catch {
      return trimmed
        .split(/[,;]/)
        .map((s) => s.trim())
        .filter(Boolean)
    }
  }
  return []
}
