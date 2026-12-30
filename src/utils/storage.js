export function getStorage(key, fallback = '') {
  try {
    if (typeof uni !== 'undefined' && uni.getStorageSync) {
      const val = uni.getStorageSync(key)
      return val === '' || val === undefined || val === null ? fallback : val
    }
    if (typeof localStorage !== 'undefined') {
      const val = localStorage.getItem(key)
      return val === null ? fallback : val
    }
  } catch {
    return fallback
  }
  return fallback
}

export function setStorage(key, value) {
  try {
    if (typeof uni !== 'undefined' && uni.setStorageSync) {
      uni.setStorageSync(key, value)
      return
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value))
    }
  } catch (e) {
    console.error('[storage] set error', e)
  }
}

export function removeStorage(key) {
  try {
    if (typeof uni !== 'undefined' && uni.removeStorageSync) {
      uni.removeStorageSync(key)
      return
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key)
    }
  } catch (e) {
    console.error('[storage] remove error', e)
  }
}

export function getJsonStorage(key, fallback = null) {
  const raw = getStorage(key, null)
  if (raw === null || raw === '') return fallback
  if (typeof raw === 'object') return raw
  try {
    return JSON.parse(raw)
  } catch {
    return fallback
  }
}

export function setJsonStorage(key, value) {
  setStorage(key, JSON.stringify(value))
}
