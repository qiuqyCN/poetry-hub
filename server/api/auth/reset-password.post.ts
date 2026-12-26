export default defineEventHandler(async (event) => {
  enforceRateLimit(event, 'reset-password', 10, 10 * 60_000)

  const body = await readBody<Record<string, unknown>>(event).catch(() => ({}))
  const token = typeof body?.token === 'string' ? body.token.trim() : ''
  const password = cleanPassword(body?.password)

  if (!token) throw authError(400, '重置链接无效或已过期')

  const db = useDb()
  const now = Date.now()
  const tokenHash = sha256(token)
  const resetRow = db.prepare('SELECT user_id, expires_at FROM password_resets WHERE token_hash = ? AND used_at IS NULL')
    .get(tokenHash) as unknown as { user_id: number; expires_at: number } | undefined

  if (!resetRow || resetRow.expires_at <= now) {
    throw authError(400, '重置链接无效或已过期')
  }

  db.exec('BEGIN')
  try {
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(password), resetRow.user_id)
    db.prepare('UPDATE password_resets SET used_at = ? WHERE token_hash = ?').run(now, tokenHash)
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(resetRow.user_id)
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }

  return { data: { ok: true } }
})
