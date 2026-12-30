const DEFAULT_API_ORIGIN = 'https://mail.popyq.com'

function cleanOrigin(raw) {
  return String(raw || '').trim().replace(/\/+$/, '')
}

function getStorageApiOrigin() {
  try {
    if (typeof uni !== 'undefined' && typeof uni.getStorageSync === 'function') {
      const override = cleanOrigin(uni.getStorageSync('api_origin'))
      if (override) return override
    }
  } catch {
    // 忽略测试环境无 uni 时的异常
  }
  return ''
}

export function getApiOrigin() {
  // 允许运行时覆盖（便于私有化部署切换后端），默认使用环境变量或线上 CF Worker 域名
  const override = getStorageApiOrigin()
  if (override) return override
  const envOrigin = cleanOrigin(import.meta?.env?.VITE_API_ORIGIN)
  if (envOrigin) return envOrigin
  return DEFAULT_API_ORIGIN
}

export function getWsOrigin() {
  const override = getStorageApiOrigin()
  if (override) {
    return override.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:')
  }
  const envWs = cleanOrigin(import.meta?.env?.VITE_WS_ORIGIN)
  if (envWs) return envWs
  return getApiOrigin().replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:')
}

/**
 * 在 H5 下若用户未显式配置自定义 API 节点，优先走同源反向代理（Vite dev proxy 或 Nginx 生产反代），
 * 避免浏览器跨域（CORS）问题；在微信小程序等非 H5 端始终直连 Cloudflare Worker 绝对 HTTPS 地址。
 */
function shouldUseSameOriginProxy() {
  // #ifdef H5
  if (typeof window === 'undefined' || !window.location) return false
  if (getStorageApiOrigin()) return false
  return window.location.protocol === 'http:' || window.location.protocol === 'https:'
  // #endif
  return false
}

export function resolveApiUrl(path = '') {
  const p = path.startsWith('/') ? path : `/${path}`
  if (shouldUseSameOriginProxy()) {
    return `/api${p}`
  }
  return `${getApiOrigin()}/api${p}`
}

export function resolveStaticUrl(path = '') {
  if (!path) return ''
  if (/^https?:\/\//i.test(path)) return path
  const p = path.startsWith('/') ? path : `/${path}`
  if (shouldUseSameOriginProxy()) {
    return p
  }
  return `${getApiOrigin()}${p}`
}

export function resolveWsUrl(scope, token) {
  const query = `scope=${encodeURIComponent(scope)}&token=${encodeURIComponent(token)}`
  if (shouldUseSameOriginProxy()) {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    return `${proto}//${window.location.host}/realtime?${query}`
  }
  return `${getWsOrigin()}/realtime?${query}`
}
