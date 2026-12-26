const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const USERNAME_RE = /^[a-zA-Z0-9_\u4e00-\u9fa5]{2,20}$/

export function cleanUsername(value: unknown) {
  const username = typeof value === 'string' ? value.trim() : ''
  if (!USERNAME_RE.test(username)) {
    throw authError(400, '用户名需为 2-20 位中文、字母、数字或下划线')
  }
  return username
}

export function cleanEmail(value: unknown) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : ''
  if (!email || email.length > 120 || !EMAIL_RE.test(email)) {
    throw authError(400, '请输入正确的邮箱地址')
  }
  return email
}

export function cleanPassword(value: unknown) {
  const password = typeof value === 'string' ? value : ''
  if (password.length < 8 || password.length > 64) {
    throw authError(400, '密码长度需在 8-64 位之间')
  }
  return password
}

export function cleanNickname(value: unknown, fallback = '') {
  const nickname = typeof value === 'string' ? value.trim() : ''
  if (!nickname) {
    if (fallback) return fallback
    throw authError(400, '昵称长度需在 1-20 个字符之间')
  }
  if (nickname.length > 20) {
    throw authError(400, '昵称长度需在 1-20 个字符之间')
  }
  return nickname
}
