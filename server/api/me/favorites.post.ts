import { poemKey } from '#shared/utils/poem'

export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  const body = await readBody<Record<string, unknown>>(event).catch(() => ({}))
  const poem = parsePoemSnapshot(body?.poem)
  const key = poemKey(poem)

  useDb()
    .prepare('INSERT INTO favorites (user_id, poem_key, poem_json, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(user_id, poem_key) DO NOTHING')
    .run(user.id, key, JSON.stringify(poem), Date.now())

  return { data: { favorited: true, key } }
})
