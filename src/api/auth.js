import http from './http.js'

export function login(email, password, token = '') {
  return http.post('/login', { email, password, token })
}

export function logout() {
  return http.delete('/logout')
}

export function register(form) {
  return http.post('/register', form)
}

export function oauthLinuxDoLogin(code, redirectUri) {
  return http.post('/oauth/linuxDo/login', { code, redirectUri })
}

export function oauthGithubLogin(code, redirectUri) {
  return http.post('/oauth/github/login', { code, redirectUri })
}

export function oauthGoogleLogin(code, redirectUri) {
  return http.post('/oauth/google/login', { code, redirectUri })
}

export function oauthBindUser(form) {
  return http.put('/oauth/bindUser', form)
}
