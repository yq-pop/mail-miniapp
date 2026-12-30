import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'
import utc from 'dayjs/plugin/utc'
import timezone from 'dayjs/plugin/timezone'
import { getStorage } from '@/utils/storage.js'

dayjs.extend(utc)
dayjs.extend(timezone)

export function getLocalTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai'
  } catch {
    return 'Asia/Shanghai'
  }
}

export function setDayLocale(lang) {
  dayjs.locale(lang === 'en' ? 'en' : 'zh-cn')
}

export function tzDayjs(time) {
  if (!time) return dayjs()
  return dayjs.utc(time).tz(getLocalTimeZone())
}

export function toUtc(time) {
  return dayjs(time).utc()
}

export function fromNow(date, langOverride) {
  if (!date) return ''
  const lang = langOverride || getStorage('lang', 'zh') || 'zh'
  setDayLocale(lang)
  const d = tzDayjs(date)
  const now = dayjs()
  const diffSeconds = now.diff(d, 'second')
  const diffMinutes = now.diff(d, 'minute')
  const diffHours = now.diff(d, 'hour')
  const isToday = now.isSame(d, 'day')

  if (lang === 'en') {
    if (isToday) {
      if (diffSeconds < 60) return 'Just now'
      if (diffMinutes < 60) return `${diffMinutes} min ago`
      if (diffHours < 2) return `${diffHours} hour ago`
      return d.format('hh:mm A')
    }
    if (now.subtract(1, 'day').isSame(d, 'day')) return d.format('MMM D')
    return d.year() === now.year() ? d.format('MMM D') : d.format('YYYY/MM/DD')
  }

  if (isToday) {
    if (diffSeconds < 60) return '几秒前'
    if (diffMinutes < 60) return `${diffMinutes}分钟前`
    if (diffHours >= 1 && diffHours < 2) return '1小时前'
    return d.format('HH:mm')
  }
  if (now.subtract(1, 'day').isSame(d, 'day')) return `昨天 ${d.format('HH:mm')}`
  if (now.subtract(2, 'day').isSame(d, 'day')) return `前天 ${d.format('HH:mm')}`
  return d.year() === now.year() ? d.format('M月D日') : d.format('YYYY/M/D')
}

export function formatDetailDate(time, langOverride) {
  if (!time) return ''
  const lang = langOverride || getStorage('lang', 'zh') || 'zh'
  setDayLocale(lang)
  const d = tzDayjs(time)
  const now = dayjs()
  const isSameYear = now.year() === d.year()
  if (lang === 'en') {
    return isSameYear ? d.format('ddd, MMM D, h:mm A') : d.format('ddd, MMM D, YYYY, h:mm A')
  }
  return d.format('YYYY年M月D日 ddd HH:mm')
}

export function sleep(ms = 50) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
