export function isEmail(email) {
  const reg = /^[a-zA-Z0-9!#$%&'*+/=?^_`{|}~.-]+@([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}$/
  return reg.test(String(email || '').trim())
}

export function isDomain(str) {
  return /^(?!:\/\/)([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}$/.test(String(str || '').trim())
}

export function isIpUrl(url) {
  if (!url) return false
  try {
    const cleaned = String(url).startsWith('http') ? String(url) : `https://${url}`
    const match = cleaned.match(/^https?:\/\/([^/:?#]+)/i)
    const hostname = match ? match[1] : ''
    if (/^(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)$/.test(hostname)) {
      return true
    }
    return hostname.includes(':')
  } catch {
    return false
  }
}

export function getExtName(fileName = '') {
  const index = String(fileName).lastIndexOf('.')
  return index !== -1 ? String(fileName).slice(index + 1).toLowerCase() : ''
}

export function isImageFile(fileName = '') {
  return ['png', 'jpg', 'jpeg', 'bmp', 'gif', 'webp', 'jfif'].includes(getExtName(fileName))
}

export function formatBytes(bytes = 0) {
  const num = Number(bytes || 0)
  if (!num || num <= 0) return '0 B'
  const k = 1024
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.min(Math.floor(Math.log(num) / Math.log(k)), units.length - 1)
  return `${(num / Math.pow(k, i)).toFixed(2)} ${units[i]}`
}
