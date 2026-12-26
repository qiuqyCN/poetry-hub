import { poemKey } from '#shared/utils/poem'

export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  const body = await readBody<Record<string, unknown>>(event).catch(() => ({}))
  let key = typeof body?.key === 'string' ? body.key.trim() : ''
  if (!key && body?.poem) key = poemKey(parsePoemSnapshot(body.poem))
  if (!key || key.length > 500) throw authError(400, '缺少诗词标识')

  useDb().prepare('DELETE FROM favorites WHERE user_id = ? AND poem_key = ?').run(user.id, key)
  return { data: { favorited: false, key } }
})
