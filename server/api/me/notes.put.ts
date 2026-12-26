import { poemKey } from '#shared/utils/poem'

export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  const body = await readBody<Record<string, unknown>>(event).catch(() => ({}))
  const poem = parsePoemSnapshot(body?.poem)
  const content = typeof body?.content === 'string' ? body.content.trim() : ''

  if (!content) throw authError(400, '笔记内容不能为空')
  if (content.length > 2000) throw authError(400, '笔记最多 2000 字')

  const db = useDb()
  const key = poemKey(poem)
  const now = Date.now()
  const existing = db.prepare('SELECT created_at FROM notes WHERE user_id = ? AND poem_key = ?')
    .get(user.id, key) as unknown as { created_at: number } | undefined
  const createdAt = existing?.created_at ?? now

  db.prepare(`
    INSERT INTO notes (user_id, poem_key, poem_json, content, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, poem_key) DO UPDATE SET
      poem_json = excluded.poem_json,
      content = excluded.content,
      updated_at = excluded.updated_at
  `).run(user.id, key, JSON.stringify(poem), content, createdAt, now)

  return { data: { key, poem, content, createdAt, updatedAt: now } }
})
