import { poemKey } from '#shared/utils/poem'

export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  const body = await readBody<Record<string, unknown>>(event).catch(() => ({}))
  const poem = parsePoemSnapshot(body?.poem)
  const key = poemKey(poem)
  const now = Date.now()

  useDb().prepare(`
    INSERT INTO histories (user_id, poem_key, poem_json, viewed_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(user_id, poem_key) DO UPDATE SET
      poem_json = excluded.poem_json,
      viewed_at = excluded.viewed_at
  `).run(user.id, key, JSON.stringify(poem), now)

  return { data: { ok: true, key } }
})
