import http from './http.js'

export function loginUserInfo() {
  return http.get('/my/loginUserInfo')
}

export function resetPassword(password) {
  return http.put('/my/resetPassword', { password })
}

export function userDeleteSelf() {
  return http.delete('/my/delete')
}
