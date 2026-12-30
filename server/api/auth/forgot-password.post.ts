import { randomBytes } from 'node:crypto'

const GENERIC_MESSAGE = '如果该邮箱已注册，我们已发送重置链接，请查收邮件。'

export default defineEventHandler(async (event) => {
  enforceRateLimit(event, 'forgot-password', 6, 10 * 60_000)

  const body = await readBody<Record<string, unknown>>(event).catch(() => ({}))
  const email = cleanEmail(body?.email)
  const userRow = findUserByEmail(email)

  if (!userRow) return { data: { ok: true, message: GENERIC_MESSAGE } }

  const db = useDb()
  const now = Date.now()
  const token = randomBytes(32).toString('base64url')
  const expiresAt = now + 30 * 60_000

  db.prepare('DELETE FROM password_resets WHERE user_id = ? OR expires_at <= ?').run(userRow.id, now)
  db.prepare('INSERT INTO password_resets (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
    .run(sha256(token), userRow.id, expiresAt, now)

  const origin = (process.env.PUBLIC_SITE_URL || getRequestURL(event).origin).replace(/\/+$/, '')
  const resetUrl = `${origin}/reset-password?token=${token}`

  if (isMailConfigured()) {
    try {
      await sendPasswordResetMail(userRow.email, userRow.nickname, resetUrl)
    } catch (error) {
      console.error('[mail] password reset failed', error instanceof Error ? error.message : error)
      throw authError(502, '邮件发送失败，请稍后再试')
    }
    return { data: { ok: true, message: GENERIC_MESSAGE } }
  }

  // 未配置邮件服务时：服务端只记日志，开发模式下把链接返回给页面方便本地调试
  console.warn('[mail] RESEND_API_KEY 未配置，重置链接：', resetUrl)
  return {
    data: {
      ok: true,
      message: GENERIC_MESSAGE,
      ...(import.meta.dev ? { devResetUrl: resetUrl } : {}),
    },
  }
})
