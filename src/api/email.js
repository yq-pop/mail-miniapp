import http from './http.js'

export function emailList(accountId, allReceive, emailId, timeSort, size, type, full, searchParams = {}) {
  const { type: searchType, text, startDate, endDate } = searchParams || {}
  return http.get('/email/list', {
    params: {
      accountId,
      allReceive,
      emailId,
      timeSort,
      size,
      type,
      full,
      searchType,
      text,
      startDate,
      endDate,
    },
  })
}

export function emailDelete(emailIds) {
  const ids = Array.isArray(emailIds) ? emailIds.join(',') : String(emailIds)
  return http.delete('/email/delete', { params: { emailIds: ids } })
}

export function emailLatest(emailId, accountId, allReceive) {
  return http.get('/email/latest', {
    params: { emailId, accountId, allReceive },
    noMsg: true,
    timeout: 35000,
  })
}

export function emailRead(emailIds) {
  const ids = Array.isArray(emailIds) ? emailIds : [emailIds]
  return http.put('/email/read', { emailIds: ids }, { noMsg: true })
}

export function emailSend(form) {
  return http.post('/email/send', form, { noMsg: true, timeout: 60000 })
}

export function starAdd(emailId) {
  return http.post('/star/add', { emailId })
}

export function starCancel(emailId) {
  return http.delete('/star/cancel', { params: { emailId } })
}

export function starList(emailId = 0, size = 30, full = 0) {
  return http.get('/star/list', { params: { emailId, size, full } })
}

export function translateEmail(emailId, target = 'zh') {
  return http.post('/email/translate', { emailId, target }, { timeout: 30000, noMsg: true })
}
