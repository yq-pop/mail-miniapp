import http from './http.js'

// 全部邮件（管理员）
export function allEmailList(params = {}) {
  return http.get('/allEmail/list', { params })
}

export function allEmailDelete(emailIds) {
  const ids = Array.isArray(emailIds) ? emailIds.join(',') : String(emailIds)
  return http.delete('/allEmail/delete', { params: { emailIds: ids } })
}

export function allEmailBatchDelete(params = {}) {
  return http.delete('/allEmail/batchDelete', { params })
}

export function allEmailLatest(emailId) {
  return http.get('/allEmail/latest', { params: { emailId }, noMsg: true, timeout: 35000 })
}

// 用户管理
export function userList(params = {}) {
  return http.get('/user/list', { params })
}

export function userAdd(form) {
  return http.post('/user/add', form)
}

export function userSetPwd(params) {
  return http.put('/user/setPwd', params)
}

export function userSetStatus(params) {
  return http.put('/user/setStatus', params)
}

export function userSetType(params) {
  return http.put('/user/setType', params)
}

export function userDelete(userIds) {
  const ids = Array.isArray(userIds) ? userIds.join(',') : String(userIds)
  return http.delete('/user/delete', { params: { userIds: ids } })
}

export function userResetSendCount(userId) {
  return http.put('/user/resetSendCount', { userId })
}

export function userRestore(userId, type = 0) {
  return http.put('/user/restore', { userId, type })
}

export function userAllAccount(userId, num = 1, size = 30) {
  return http.get('/user/allAccount', { params: { userId, num, size } })
}

export function userReceiveEmails(params = {}) {
  return http.get('/user/receiveEmails', { params })
}

export function userReceiveEmailDetail(params = {}) {
  return http.get('/user/receiveEmailDetail', { params })
}

export function userDeleteAccount(accountId) {
  return http.delete('/user/deleteAccount', { params: { accountId } })
}

// 角色与权限
export function roleList() {
  return http.get('/role/list')
}

export function rolePermTree() {
  return http.get('/role/tree')
}

export function roleSelectUse() {
  return http.get('/role/selectUse')
}

export function roleAdd(params) {
  return http.post('/role/add', params)
}

export function roleSet(params) {
  return http.put('/role/set', params)
}

export function roleDelete(roleId) {
  return http.delete('/role/delete', { params: { roleId } })
}

export function roleSetDefault(roleId) {
  return http.put('/role/setDefault', { roleId })
}

// 注册密钥
export function regKeyList(params = {}) {
  return http.get('/regKey/list', { params })
}

export function regKeyAdd(form) {
  return http.post('/regKey/add', form)
}

export function regKeyDelete(regKeyIds) {
  const ids = Array.isArray(regKeyIds) ? regKeyIds.join(',') : String(regKeyIds)
  return http.delete('/regKey/delete', { params: { regKeyIds: ids } })
}

export function regKeyClearNotUse() {
  return http.delete('/regKey/clearNotUse')
}

export function regKeyHistory(regKeyId) {
  return http.get('/regKey/history', { params: { regKeyId } })
}

// 系统设置
export function websiteConfig() {
  return http.get('/setting/websiteConfig')
}

export function settingQuery() {
  return http.get('/setting/query')
}

export function settingSet(setting) {
  return http.put('/setting/set', setting)
}

export function setBackground(background) {
  return http.put('/setting/setBackground', { background })
}

export function deleteBackground() {
  return http.delete('/setting/deleteBackground')
}

export function setBlackList(params) {
  return http.put('/setting/setBlacklist', params)
}

// 数据分析
export function analysisEcharts(timeZone) {
  return http.get('/analysis/echarts', { params: { timeZone } })
}

export function analysisGrowth(timeZone) {
  return http.get('/analysis/echarts/growth', { params: { timeZone } })
}
