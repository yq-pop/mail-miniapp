import { getStorage, setStorage, removeStorage } from '@/utils/storage.js'

export const COLOR_THEMES = [
  { id: 'indigo', labelKey: 'colorIndigo', color: '#6366f1', gradient: 'linear-gradient(135deg, #6366f1, #4f46e5)' },
  { id: 'jade', labelKey: 'colorJade', color: '#3d8b84', gradient: 'linear-gradient(135deg, #3d8b84, #2d726c)' },
  { id: 'sky', labelKey: 'colorSky', color: '#0ea5e9', gradient: 'linear-gradient(135deg, #0ea5e9, #0284c7)' },
  { id: 'emerald', labelKey: 'colorEmerald', color: '#10b981', gradient: 'linear-gradient(135deg, #10b981, #059669)' },
  { id: 'amber', labelKey: 'colorAmber', color: '#f59e0b', gradient: 'linear-gradient(135deg, #f59e0b, #d97706)' },
  { id: 'rose', labelKey: 'colorRose', color: '#f43f5e', gradient: 'linear-gradient(135deg, #f43f5e, #e11d48)' },
  { id: 'purple', labelKey: 'colorPurple', color: '#a855f7', gradient: 'linear-gradient(135deg, #a855f7, #9333ea)' },
]

export const LOGIN_TEMPLATES = [
  { id: 'editorial', labelKey: 'templateEditorial' },
  { id: 'minimal', labelKey: 'templateMinimal' },
  { id: 'window', labelKey: 'templateWindow' },
  { id: 'grid', labelKey: 'templateGrid' },
  { id: 'envelope', labelKey: 'templateEnvelope' },
  { id: 'passport', labelKey: 'templatePassport' },
  { id: 'custom', labelKey: 'templateCustom' },
]

export const LAYOUT_MODES = [
  { id: 'island', labelKey: 'layoutIsland' },
  { id: 'default', labelKey: 'layoutDefault' },
  { id: 'compact', labelKey: 'layoutCompact' },
  { id: 'top', labelKey: 'layoutTop' },
]

const COLOR_IDS = new Set(COLOR_THEMES.map((i) => i.id))
const TEMPLATE_IDS = new Set(LOGIN_TEMPLATES.map((i) => i.id))
const LAYOUT_IDS = new Set(LAYOUT_MODES.map((i) => i.id))

export function normalizeColorTheme(val) {
  return COLOR_IDS.has(val) ? val : 'indigo'
}

export function normalizeLoginTemplate(val) {
  return TEMPLATE_IDS.has(val) ? val : 'editorial'
}

export function normalizeLayoutMode(val) {
  return LAYOUT_IDS.has(val) ? val : 'island'
}

export function getPersonalColorTheme() {
  const val = getStorage('xi_personal_color_theme', '')
  return COLOR_IDS.has(val) ? val : ''
}

export function setPersonalColorTheme(val) {
  if (COLOR_IDS.has(val)) {
    setStorage('xi_personal_color_theme', val)
    return val
  }
  removeStorage('xi_personal_color_theme')
  return ''
}

export function getThemeColorHex(themeId) {
  return COLOR_THEMES.find((t) => t.id === themeId)?.color || '#6366f1'
}

export function buildThemeClass(colorTheme = 'indigo', dark = false) {
  return `xi-root xi-theme-${normalizeColorTheme(colorTheme)}${dark ? ' xi-dark' : ''}`
}
