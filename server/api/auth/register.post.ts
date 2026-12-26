export default defineEventHandler(async (event) => {
  enforceRateLimit(event, 'register', 10, 10 * 60_000)

  const body = await readBody<Record<string, unknown>>(event).catch(() => ({}))
  const username = cleanUsername(body?.username)
  const email = cleanEmail(body?.email)
  const password = cleanPassword(body?.password)
  const nickname = cleanNickname(body?.nickname, username)

  if (findUserByUsername(username)) throw authError(409, '该用户名已被使用')
  if (findUserByEmail(email)) throw authError(409, '该邮箱已被注册')

  const now = Date.now()
  let userId: number

  try {
    const result = useDb()
      .prepare('INSERT INTO users (username, email, nickname, password_hash, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(username, email, nickname, hashPassword(password), now)
    userId = Number(result.lastInsertRowid)
  } catch (error) {
    console.error('[auth] register', error instanceof Error ? error.message : error)
    throw authError(409, '该用户名或邮箱已被注册')
  }

  createSession(event, userId)
  return { data: { id: userId, username, email, nickname, createdAt: now } }
})
