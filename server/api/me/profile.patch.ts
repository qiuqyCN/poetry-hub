export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  const body = await readBody<Record<string, unknown>>(event).catch(() => ({}))
  const nickname = cleanNickname(body?.nickname)

  useDb().prepare('UPDATE users SET nickname = ? WHERE id = ?').run(nickname, user.id)
  return { data: { ...user, nickname } }
})
