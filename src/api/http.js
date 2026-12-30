import { resolveApiUrl } from '@/config/env.js'
import { getStorage, removeStorage } from '@/utils/storage.js'

function buildQuery(params = {}) {
  const parts = []
  Object.keys(params || {}).forEach((key) => {
    const val = params[key]
    if (val === undefined || val === null || val === '') return
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(val))}`)
  })
  return parts.join('&')
}

function showErrorToast(message) {
  if (!message) return
  if (typeof uni !== 'undefined' && uni.showToast) {
    uni.showToast({
      title: String(message).slice(0, 60),
      icon: 'none',
      duration: 2400,
    })
  }
}

let redirectingToLogin = false

function redirectLoginOnce() {
  if (redirectingToLogin) return
  redirectingToLogin = true
  removeStorage('token')
  if (typeof uni !== 'undefined' && uni.reLaunch) {
    uni.reLaunch({
      url: '/pages/login/index',
      complete: () => {
        setTimeout(() => {
          redirectingToLogin = false
        }, 600)
      },
    })
  } else {
    redirectingToLogin = false
  }
}

export function request({
  url,
  method = 'GET',
  data = undefined,
  params = undefined,
  timeout = 30000,
  noMsg = false,
  header = {},
}) {
  const token = getStorage('token', '')
  const lang = getStorage('lang', 'zh') || 'zh'
  const qs = buildQuery(params)
  const fullUrl = resolveApiUrl(url) + (qs ? (url.includes('?') ? `&${qs}` : `?${qs}`) : '')

  const reqHeader = {
    'accept-language': lang,
    ...header,
  }
  if (token) {
    reqHeader.Authorization = token
  }
  if (method !== 'GET' && !reqHeader['Content-Type']) {
    reqHeader['Content-Type'] = 'application/json'
  }

  return new Promise((resolve, reject) => {
    uni.request({
      url: fullUrl,
      method,
      data: method === 'GET' ? undefined : data,
      header: reqHeader,
      timeout,
      success(res) {
        const status = res.statusCode
        const body = res.data
        if (status >= 500) {
          const err = { code: status, message: '服务器繁忙，请稍后重试' }
          if (!noMsg) showErrorToast(err.message)
          reject(err)
          return
        }
        if (body && typeof body === 'object' && 'code' in body) {
          if (body.code === 200) {
            resolve(body.data)
            return
          }
          if (body.code === 401) {
            if (!noMsg) showErrorToast(body.message || '登录已过期，请重新登录')
            redirectLoginOnce()
            reject(body)
            return
          }
          if (!noMsg) showErrorToast(body.message || '请求失败，请稍后再试')
          reject(body)
          return
        }
        if (status >= 200 && status < 300) {
          resolve(body)
          return
        }
        const err = { code: status, message: '请求失败，请稍后再试' }
        if (!noMsg) showErrorToast(err.message)
        reject(err)
      },
      fail(error) {
        const isTimeout = String(error?.errMsg || '').toLowerCase().includes('timeout')
        const message = isTimeout ? '请求超时，请稍后重试' : '网络错误，请检查网络连接'
        if (!noMsg) showErrorToast(message)
        reject({ code: 0, message, raw: error })
      },
    })
  })
}

const http = {
  get(url, config = {}) {
    return request({ url, method: 'GET', ...config })
  },
  post(url, data = {}, config = {}) {
    return request({ url, method: 'POST', data, ...config })
  },
  put(url, data = {}, config = {}) {
    return request({ url, method: 'PUT', data, ...config })
  },
  delete(url, config = {}) {
    return request({ url, method: 'DELETE', ...config })
  },
}

export { buildQuery }
export default http
