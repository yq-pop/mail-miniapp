import { describe, it, expect } from 'vitest'
import { isEmail, isDomain, formatBytes, isImageFile } from '../src/utils/verify.js'
import {
  cvtR2Url,
  sanitizeEmailHtml,
  proxyEmailImages,
  parseAddressList,
  stripHtmlToText,
} from '../src/utils/email-html.js'
import { buildThemeClass, COLOR_THEMES, LOGIN_TEMPLATES } from '../src/utils/appearance.js'
import { toUtc, formatDetailDate } from '../src/utils/day.js'

describe('verify utils', () => {
  it('validates email addresses accurately', () => {
    expect(isEmail('admin@popyq.com')).toBe(true)
    expect(isEmail('user.name+tag@sub.zf.do')).toBe(true)
    expect(isEmail('not-an-email')).toBe(false)
    expect(isEmail('bad@')).toBe(false)
  })

  it('validates domains and formats bytes', () => {
    expect(isDomain('mail.popyq.com')).toBe(true)
    expect(isDomain('invalid_domain')).toBe(false)
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(1024)).toBe('1.00 KB')
    expect(isImageFile('photo.PNG')).toBe(true)
    expect(isImageFile('invoice.pdf')).toBe(false)
  })
})

describe('email html sanitization & image proxy', () => {
  it('strips dangerous script/iframe/event handlers', () => {
    const raw = `<div onclick="alert(1)"><script>evil()</script><p>Hello <b>World</b></p><a href="javascript:steal()">bad</a></div>`
    const safe = sanitizeEmailHtml(raw)
    expect(safe).not.toContain('<script')
    expect(safe).not.toContain('onclick')
    expect(safe).not.toContain('javascript:')
    expect(safe).toContain('Hello')
  })

  it('rewrites remote images to Worker /proxy endpoint', () => {
    const html = `<p><img src="https://cdn.example.com/a.png" /><img src="data:image/png;base64,AAA" /></p>`
    const out = proxyEmailImages(html, 42, 'https://mail.popyq.com')
    expect(out).toContain('https://mail.popyq.com/proxy?url=https%3A%2F%2Fcdn.example.com%2Fa.png&emailId=42')
    expect(out).toContain('data:image/png;base64,AAA')
  })

  it('converts R2 object keys and parses JSON/CSV address lists', () => {
    expect(cvtR2Url('att/1.png', 'https://r2.popyq.com/')).toBe('https://r2.popyq.com/att/1.png')
    expect(cvtR2Url('https://cdn.a.com/x.png', 'https://r2.popyq.com')).toBe('https://cdn.a.com/x.png')
    expect(parseAddressList('[{"address":"a@b.com"},{"address":"c@d.com"}]')).toEqual(['a@b.com', 'c@d.com'])
    expect(parseAddressList('x@y.com, z@w.com')).toEqual(['x@y.com', 'z@w.com'])
    expect(stripHtmlToText('<p>Hello &amp; <b>Welcome</b></p>')).toBe('Hello & Welcome')
  })
})

describe('appearance & date helpers', () => {
  it('builds theme class and exposes all 7 themes & 7 login templates', () => {
    expect(COLOR_THEMES.length).toBe(7)
    expect(LOGIN_TEMPLATES.length).toBe(7)
    expect(buildThemeClass('jade', true)).toBe('xi-root xi-theme-jade xi-dark')
    expect(buildThemeClass('unknown', false)).toBe('xi-root xi-theme-indigo')
  })

  it('formats UTC timestamps and detail date safely', () => {
    const utcStr = toUtc('2026-12-30 10:00:00').format('YYYY-MM-DD HH:mm:ss')
    expect(utcStr).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/)
    const zhDate = formatDetailDate('2026-12-30 08:00:00', 'zh')
    expect(zhDate).toContain('2026年')
  })
})
