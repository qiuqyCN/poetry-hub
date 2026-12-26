export default defineEventHandler(async (event) => {
  enforceRateLimit(event, 'login', 12, 60_000)

  const body = await readBody<Record<string, unknown>>(event).catch(() => ({}))
  const identifier = typeof body?.identifier === 'string'
    ? body.identifier.trim()
    : typeof body?.username === 'string' ? body.username.trim() : ''
  const password = typeof body?.password === 'string' ? body.password : ''

  if (!identifier || !password) throw authError(400, '请输入用户名/邮箱和密码')

  const userRow = identifier.includes('@')
    ? findUserByEmail(identifier)
    : findUserByUsername(identifier)

  if (!userRow || !verifyPassword(password, userRow.password_hash ?? '')) {
    throw authError(401, '用户名或密码不正确')
  }

  createSession(event, userRow.id)
  return { data: toSessionUser(userRow) }
})
