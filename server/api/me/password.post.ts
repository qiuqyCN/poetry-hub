export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  enforceRateLimit(event, 'change-password', 10, 10 * 60_000)
  const body = await readBody<Record<string, unknown>>(event).catch(() => ({}))
  const currentPassword = typeof body?.currentPassword === 'string' ? body.currentPassword : ''
  const newPassword = cleanPassword(body?.newPassword)

  const row = useDb().prepare('SELECT password_hash FROM users WHERE id = ?')
    .get(user.id) as unknown as { password_hash: string } | undefined

  if (!row || !verifyPassword(currentPassword, row.password_hash)) {
    throw authError(400, '当前密码不正确')
  }
  if (currentPassword === newPassword) {
    throw authError(400, '新密码不能与当前密码相同')
  }

  useDb().prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(newPassword), user.id)
  revokeOtherSessions(user.id, getSessionToken(event))
  return { data: { ok: true } }
})
